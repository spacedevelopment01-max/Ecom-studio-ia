"""les sols des huit parcours du style « descente » (voir pistes.py) : le couloir (860 × 1440 points) et ce qu'il y a autour (1400 × 1440).
Tout se répète de haut en bas sans couture : le bruit, les fissures et les objets qui passent le bord sont faits pour."""
from pistes import *
import numpy as np
RNG = np.random.default_rng


# ---------- des images qui se répètent ----------
def pbruit(l, h, pas, g, n=5, k=0.55, ax=1.0):
    """un nuage de bruit qui se raccorde à lui-même, de haut en bas et de gauche à droite (environ ± 0,5)"""
    a = np.zeros((h, l), 'f4'); f, s = 1.0, 0.0
    for i in range(n): q = max(2.0, pas / 2 ** i); H, L = max(1, round(h / q)), max(1, round(l / (q * ax))); r = np.pad(RNG(g + i).random((H, L)).astype('f4') - 0.5, 4, 'wrap'); a += f * np.asarray(Image.fromarray(r, 'F').resize((l, h), Image.BICUBIC, box=(4, 4, L + 4, H + 4))); s += f; f *= k
    return a / s
def pflou(a, s):
    n = max(1, int(3 * s)); w = np.exp(-0.5 * (np.arange(-n, n + 1) / s) ** 2).astype('f4'); w /= w.sum(); o = a
    for ax in (0, 1): o = sum(w[i] * np.roll(o, i - n, ax) for i in range(2 * n + 1))
    return o
def pente(T, f, bas=-0.34, haut=0.30): gx = (np.roll(T, -1, 1) - np.roll(T, 1, 1)) / 2; gy = (np.roll(T, -1, 0) - np.roll(T, 1, 0)) / 2; return 1 + np.clip((gx * 0.55 + gy * 0.72) * f, bas, haut)
def doux(a, b, x): q = np.clip((x - a) / (b - a), 0, 1); return q * q * (3 - 2 * q)
def cellules(l, h, pas, g, tord=0.0, irr=0.85):
    """des plaques irrégulières : la distance au joint le plus proche (en points) et le numéro de chaque plaque"""
    r = RNG(g); H, L = max(2, round(h / pas)), max(2, round(l / pas)); ph, pl = h / H, l / L; y, x = np.mgrid[0:h, 0:l].astype('f4')
    if tord: x = x + pbruit(l, h, pas * 0.6, g + 50, 4) * tord; y = y + pbruit(l, h, pas * 0.6, g + 60, 4) * tord
    d1 = np.full((h, l), 1e9, 'f4'); d2 = d1.copy(); n1 = np.zeros((h, l), 'i4'); c1 = np.zeros((h, l, 2), 'f4'); dj = np.full((h, l), 1e9, 'f4'); S = []
    for j in range(H):
        for i in range(L): S.append(((i + 0.5 + irr * (r.random() - 0.5)) * pl, (j + 0.5 + irr * (r.random() - 0.5)) * ph, len(S)))
    T = [(u + a * l, v + b * h, k) for u, v, k in S for a in (-1, 0, 1) for b in (-1, 0, 1) if -pas * 1.6 < u + a * l < l + pas * 1.6 and -pas * 1.6 < v + b * h < h + pas * 1.6]
    for u, v, k in T: d = (x - u) ** 2 + (y - v) ** 2; m = d < d1; d1 = np.where(m, d, d1); n1 = np.where(m, k, n1); c1[m] = (u, v)
    for u, v, k in T:   # la vraie distance à la frontière entre deux plaques
        ex, ey = u - c1[..., 0], v - c1[..., 1]; n = np.sqrt(ex * ex + ey * ey); z = n > 1; q = np.where(z, ((c1[..., 0] + u) / 2 - x) * ex / np.where(z, n, 1) + ((c1[..., 1] + v) / 2 - y) * ey / np.where(z, n, 1), 1e9); dj = np.minimum(dj, q)
    return np.maximum(dj, 0), n1
def rgb(c): return np.array(hexa(c), 'f4')
def ranger_(a, f): Image.fromarray(np.clip(a, 0, 255).astype('u1')).save(f); print('RENDU', f.name, flush=True)
def photo(nom, l, h, k, tour=False):
    """la photo d'une vraie matière, répétée k fois sur la hauteur de la tuile"""
    texture(nom, '2k'); f = next(q for q in sorted((RESERVE / 'matieres' / nom).iterdir()) if 'diff' in q.name or 'col' in q.name.lower()); i = Image.open(f).convert('RGB'); i = i.rotate(90) if tour else i; c = round(h / k); i = i.resize((c, c), Image.LANCZOS); a = np.asarray(i, 'f4'); return np.tile(a, (k, l // c + 2, 1))[:h, :l]
def sol(nom, k, teinte=None, rug=None, relief=1.0, sat=1.0, val=1.0, z=0.0): m = texture(nom, '2k', 2 * k, rug, teinte, relief); regler(m, sat, val); return plan(28.8, 28.8, 0, 0, z, m=m)
def releve(f, fh, rug, force, vernis=0.0, haut=0.05):
    """une image et son relief (le blanc est haut), posés sur la tuile entière"""
    m = matiere_image(f, rug, 0, 100, vernis); t = m.node_tree; b = t.nodes['Principled BSDF']; n = t.nodes.new('ShaderNodeTexImage'); n.image = bpy.data.images.load(str(fh)); n.image.colorspace_settings.name = 'Non-Color'; n.extension = 'REPEAT'; g = t.nodes.new('ShaderNodeBump'); g.inputs['Strength'].default_value = force; g.inputs['Distance'].default_value = haut; t.links.new(n.outputs[0], g.inputs['Height']); t.links.new(g.outputs[0], b.inputs['Normal']); return m
def gris(a, nom): f = TEX / f'piste_{nom}.png'; Image.fromarray((np.clip(a, 0, 1) * 65535).astype('u2')).save(f); return f
def tuile(nom, a): f = TEX / f'piste_{nom}.png'; Image.fromarray(np.clip(a, 0, 255).astype('u1')).save(f); return f
def partout(n, g, un, l, marge=160, bords=None):
    """n objets semés au hasard ; celui qui passe le haut ou le bas de la tuile revient de l'autre côté. `bords` : (largeur) seulement le long des deux côtés"""
    G = random.Random(g)
    for i in range(n):
        x = G.uniform(0, l) if not bords else (G.uniform(bords[0], bords[1]) if i % 2 else l - G.uniform(bords[0], bords[1])); y = G.uniform(0, 1440); e = G.getstate()
        for d in (-1440, 0, 1440):
            if -marge < y + d < 1440 + marge: G.setstate(e); un(x, y + d, G, i)


# ---------- le couloir ----------
def griffonner(d, x, y, s, k, a, e, c, G):
    """un petit dessin au stylo bille : la main tremble un peu et repasse"""
    P_ = []
    if k == 0: P_ = [[(math.cos(-math.pi / 2 + i * 2.5133) * s, math.sin(-math.pi / 2 + i * 2.5133) * s) for i in range(6)]]                      # une étoile d'un seul trait
    elif k == 1: P_ = [[(math.cos(t / 6) * t * s / 90, math.sin(t / 6) * t * s / 90) for t in range(96)]]
    elif k == 2: P_ = [[(math.cos(t / 5) * s, math.sin(t / 5) * s) for t in range(34)], [(-s * .36, -s * .34), (-s * .36, -s * .10)], [(s * .36, -s * .34), (s * .36, -s * .10)], [(math.cos(t) * s * .55, math.sin(t) * s * .5 + s * .05) for t in [.35 + .25 * i for i in range(11)]]]
    elif k == 3: P_ = [[(-s, s * .8), (-s, -s * .1), (0, -s), (s, -s * .1), (s, s * .8), (-s, s * .8)], [(-s * .2, s * .8), (-s * .2, s * .2), (s * .25, s * .2), (s * .25, s * .8)]]
    elif k == 4: P_ = [[(-s * 1.2, 0), (-s * .4, -s * .12), (s * .3, s * .1), (s * 1.1, 0)], [(s * .6, -s * .4), (s * 1.12, 0), (s * .62, s * .42)]]
    elif k == 5: P_ = [[(16 * math.sin(t) ** 3 * s / 17, -(13 * math.cos(t) - 5 * math.cos(2 * t) - 2 * math.cos(3 * t) - math.cos(4 * t)) * s / 17) for t in [i / 5 for i in range(33)]]]
    elif k == 6: P_ = [[(-s, s * .5), (-s * .1, s * .5), (s * .9, s * .5), (s * .6, s * .15), (s * .1, 0), (-s * .1, -s * .4), (-s * .6, -s * .3), (-s * .8, s * .1), (-s, s * .5)]]
    elif k == 7: P_ = [[(-s, s * .1), (s, -s * .7), (-s * .1, s * .8), (-s * .3, s * .25), (-s, s * .1)], [(-s * .3, s * .25), (s, -s * .7)]]
    elif k == 8: P_ = [[(-s * .7, -s * .4), (s * .3, -s * .4), (s * .3, s * .6), (-s * .7, s * .6), (-s * .7, -s * .4), (-s * .3, -s * .8), (s * .7, -s * .8), (s * .7, s * .2), (s * .3, s * .6)], [(s * .3, -s * .4), (s * .7, -s * .8)]]
    for L in P_:
        for q in range(2): d.line([(x + (u * math.cos(a) - v * math.sin(a)) + G.uniform(-1.3, 1.3) * e * .3, y + (u * math.sin(a) + v * math.cos(a)) + G.uniform(-1.3, 1.3) * e * .3) for u, v in L], fill=(*c, 120 if q else 190), width=round(e * (1.0 if q else 1.25)), joint='curve')
def piste(nom, l=860, h=1440, res=1.25):
    L, H = round(l * res), round(h * res); f = O / f'bureau-piste_{nom}.png'
    if nom == 'cahier':
        a = rgb('#fcfaf3')[None, None] * (1 + pbruit(L, H, 420, 1, 4) * 0.030 + pbruit(L, H, 5, 7, 2) * 0.022)[..., None]; a *= pente(pbruit(L, H, 520, 12, 2) * 120, 0.09, -.03, .03)[..., None]; i = Image.fromarray(np.clip(a, 0, 255).astype('u1')).resize((2 * L, 2 * H), Image.BICUBIC); q = Image.new('RGBA', i.size, (0, 0, 0, 0)); d = ImageDraw.Draw(q); e = 2 * res; G = random.Random(3)
        for y in range(0, h, 48): d.rectangle([0, (y + 24) * e - 2.2, 2 * L, (y + 24) * e + 2.2], fill=(150, 182, 224, 235))
        d.rectangle([106 * e - 3, 0, 106 * e + 3, 2 * H], fill=(232, 98, 104, 225))
        for k, (x, y) in enumerate([(230, 130), (650, 90), (440, 300), (740, 390), (250, 520), (560, 610), (180, 770), (700, 800), (420, 930), (240, 1130), (640, 1090), (770, 1290), (420, 1320)]): griffonner(d, x * e, y * e, G.uniform(26, 40) * e, [0, 6, 2, 5, 4, 1, 7, 3, 0, 8, 2, 1, 5][k], G.uniform(-.3, .3), 2.6 * e, (58, 92, 196), G)
        i.paste(q.convert('RGB'), (0, 0), q.getchannel('A').point(lambda v: round(v * .62))); i.resize((L, H), Image.LANCZOS).save(f); return
    if nom == 'glace':
        A, B, C = pbruit(L, H, 520, 3, 5), pbruit(L, H, 120, 13, 5), pbruit(L, H, 9, 23, 2); c = rgb('#a9d6f3')[None, None] * (1 + A * .30 + B * .12 + C * .03)[..., None]; c += np.clip(A * 60, -10, 26)[..., None] * np.array([1, .8, .55], 'f4')
        for g, pas, w, o, z in ((5, 330, 2.0, .80, .2), (8, 150, 1.0, .45, .48)): d, _ = cellules(L, H, pas, g, pas * .55); m = pbruit(L, H, 260, g + 90, 3); k = doux(w, .2, d) * o * doux(z - .3, z, m + .28); c = c * (1 - k)[..., None] + 250 * k[..., None]; k2 = doux(16, 0, d) * .16 * doux(z - .3, z, m + .28); c = c * (1 - k2)[..., None] + rgb('#ffffff') * k2[..., None]
        G = RNG(2); y, x = np.mgrid[0:H, 0:L].astype('f4')   # des bulles prises dans la glace
        for _ in range(150):
            u, v, r = G.random() * L, G.random() * H, 2 + 7 * G.random() ** 3
            for dv in (-H, 0, H):
                y0, y1, x0, x1 = int(max(0, v + dv - r - 2)), int(min(H, v + dv + r + 3)), int(max(0, u - r - 2)), int(min(L, u + r + 3))
                if y1 > y0 and x1 > x0: q = np.hypot(x[y0:y1, x0:x1] - u, y[y0:y1, x0:x1] - v - dv) / r; k = (doux(1.1, .92, q) * (.16 + .34 * doux(.6, 1, q)))[..., None]; c[y0:y1, x0:x1] = c[y0:y1, x0:x1] * (1 - k) + 252 * k
        k = np.clip(doux(.04, .30, pbruit(L, H, 300, 33, 5, .6)) * (.55 + C * .8), 0, .9)[..., None]; n = rgb('#f2f9ff')[None, None] * pente(pbruit(L, H, 14, 44, 3) * 14, .20, -.14, .06)[..., None]; ranger_(c * (1 - k) + n * k, f); return
    if nom == 'lave':
        d, n = cellules(L, H, 175, 21, 46); r = photo('rock_surface', L, H, 2); g = r.mean(2) / r.mean(); v = RNG(4).random(400)[n]; haut = doux(0, 15, d) * 9 + (g - 1) * 5 + pbruit(L, H, 40, 9, 4) * 7; c = rgb('#51423e')[None, None] * ((.82 + .36 * v) * (.72 + .28 * g) * pente(haut, .16, -.46, .42))[..., None]; c = c * (doux(-2, 9, d) * .85 + .15)[..., None]
        m = doux(.02, .10, pbruit(L, H, 360, 61, 3)); w = 3.2 + pbruit(L, H, 60, 71, 3) * 5; k = (doux(1, .55, d / np.maximum(w, .4)) * m)[..., None]; co = doux(.62, .1, d / np.maximum(w, .4))[..., None]; lave_ = rgb('#e4481a') * (1 - co) + rgb('#ffc04a') * co; ranger_(c * (1 - k) + lave_ * k, f); return   # la roche, et de la lave au fond de quelques fissures : un bord net, jamais une lueur
    scene(l, h, res, 60, transparent=False)
    if nom == 'neon':   # le dessin imprimé d'un flipper, ses pastilles de plastique
        i = Image.new('RGB', (2 * l, 2 * h), '#2c2470'); d = ImageDraw.Draw(i, 'RGBA'); G = random.Random(8); T_ = [('#382e8a', 1), ('#231c5c', 1), ('#41359c', 1)]
        def rond(x, y, r, c, w=0): [d.ellipse([2 * (x - r), 2 * (y + v - r), 2 * (x + r), 2 * (y + v + r)], fill=None if w else c, outline=c if w else None, width=2 * w) for v in (-h, 0, h)]
        for x, y, r, c in ((180, 260, 300, '#372d88'), (700, 720, 340, '#241d60'), (240, 1180, 280, '#372d88'), (640, 60, 210, '#241d60')): rond(x, y, r, c); rond(x, y, r - 26, '#4a3db0', 4); rond(x, y, r - 44, '#4a3db0', 2)
        for x, y, r, w in ((180, 260, 120, 60), (700, 720, 150, 70), (240, 1180, 110, 56)):
            for v in (-h, 0, h): d.polygon([(2 * (x + u), 2 * (y + v + q)) for u, q in astre(8, r, w)], fill='#43379f')
        for k in range(26): x, y, s = G.uniform(40, 820), G.uniform(0, h), G.uniform(8, 17); [d.polygon([(2 * (x + u), 2 * (y + v + q)) for u, q in astre(4, s, s * .28)], fill='#5a4cc4') for v in (-h, 0, h)]
        ff = TEX / 'piste_neon.png'; i.save(ff); plan(8.6, 14.4, 0, 0, 0, m=matiere_image(ff, 0.42, 0, 100, 0.0))
        def pastille(x, y, r, c):
            for v in (-h, 0, h): en(cylindre(r, 0.05, 0.022, 96), x, y + v, 0.012, m=M(c, 0.22, 0.5)); en(tore(r + 0.012, 0.014), x, y + v, 0.02, m=CHROME('#8f88c8', 0.3))
        for x, y, r, c in ((430, 420, .19, '#c9466f'), (430, 470 + 40, .15, '#c98a2c'), (430, 590, .12, '#2f8f9c'), (110, 720, .16, '#2f8f9c'), (330, 860, .15, '#c98a2c'), (470, 1010, .19, '#c9466f'), (760, 1120, .15, '#c98a2c'), (610, 1330, .16, '#2f8f9c'), (90, 60, .13, '#c98a2c')): pastille(x, y, r, c)
    elif nom == 'jungle':
        sol('brown_mud_leaves_01', 3, '#cfcfa4', 0.95, 1.0, .85, .92); g = M('#5f8a35', 0.95, bosse=(18, 0.8))
        def mousse(x, y, G, i): [en(boule(G.uniform(.05, .17), 20), x + G.gauss(0, 34), y + G.gauss(0, 26), -0.02, m=M(G.choice(['#567d2e', '#6a9539', '#4b7028']), 0.95), e=(1.3, 1.1, .5)) for _ in range(26)]
        partout(9, 4, mousse, l, 130); partout(26, 9, lambda x, y, G, i: feuille_(x, y, G.uniform(.35, .75), G.uniform(0, 360), G.choice(['#6f9c3a', '#8a7a34', '#a5692c', '#4f8038']), .02, G), l, 90); partout(34, 12, lambda x, y, G, i: en(boule(G.uniform(.04, .11), 20), x, y, 0, G.uniform(0, 90), G.uniform(0, 90), 0, m=M(G.choice(['#8d8778', '#a39c8b', '#6f6a5e']), .8), e=(1.3, 1, .7)), l, 30)
    elif nom == 'bonbon':
        ha = np.clip(.5 + pbruit(1024, 1720, 420, 5, 3) * .9, 0, 1); plan(8.6, 14.4, 0, 0, 0, m=releve(tuile('bonbon', np.ones((8, 8, 3)) * rgb('#ffb3cd')), gris(ha, 'bonbon_h'), 0.30, 0.5, 0.35, 0.5)); C = ['#ffffff', '#ffd64f', '#62c8f2', '#9a6fe8', '#74d19a', '#ff6f9d']
        partout(120, 6, lambda x, y, G, i: en(cylindre(0.042, G.uniform(.22, .30), 0.038, 24), x, y, 0.035, 90, 0, G.uniform(0, 180), m=M(C[i % 6], 0.22, 0.8)), l, 30); partout(46, 16, lambda x, y, G, i: en(boule(0.05, 20), x, y, 0.03, m=M(C[(i * 5) % 6], 0.18, 0.9)), l, 20)
    elif nom == 'espace':
        en(plan(9, 28, 0, 0, 0), 430, 720, 0, m=M('#6d7689', 0.6)); G = random.Random(5); T_ = ['#d3d8e1', '#c8cedA', '#dde1e8', '#cdd3de']; ys = [0, 240, 480, 720, 960, 1200]
        for j, y in enumerate(ys):
            c = [[0, 290, 610, 860], [0, 430, 860], [0, 210, 520, 860], [0, 340, 860], [0, 250, 650, 860], [0, 470, 860]][j]
            for i in range(len(c) - 1):
                w = (c[i + 1] - c[i]) / 100; X = (c[i] + c[i + 1]) / 2
                for v in (-h, 0, h): en(boite(w - .045, 2.355, 0.09, 0.022, 3), X, y + 120 + v, 0.045, m=COQUE(T_[(i + j * 2) % 4], 0.42))
                for u in (-1, 1): [en(cylindre(0.028, 0.02, 0.008, 20), X + u * (w * 50 - 13), y + 14 + 212 * q / 4, 0.092, m=CHROME('#98a1b1', 0.3)) for q in range(5)]
        for x, y, w, z in ((150, 60, 1.4, 0), (640, 300, 1.7, 0), (450, 1060, 1.5, 0)): [en(boite(w, 0.055, 0.03, 0.02), x, y + 20 * q, 0.092, m=M('#47506a', 0.5)) for q in range(5)]
        for x, y in ((700, 560), (110, 860), (560, 1300)): en(tore(0.30, 0.035), x, y, 0.10, m=CHROME('#aab2c1', 0.28)); en(cylindre(0.29, 0.03, 0.01), x, y, 0.095, m=COQUE('#b9c0cc')); [en(cylindre(0.03, 0.02, 0.008, 6), x + 22 * math.cos(a), y + 22 * math.sin(a), 0.115, m=CHROME()) for a in [i * 1.0472 for i in range(6)]]
        for x, y, w, hh, c in ((520, 90, .52, .11, '#ef7a22'), (240, 640, .11, .60, '#ef7a22'), (760, 1010, .11, .60, '#ef7a22'), (430, 830, .52, .11, '#33406a')): en(boite(w, hh, 0.006, 0.001), x, y, 0.092, m=M(c, 0.45))
    elif nom == 'chantier':
        sol('concrete_wall_008', 2, None, 0.9, 0.7, .55, 1.9); j = M('#a59f92', 0.95)
        for y in (0, 480, 960, 1440): en(plan(9, 0.035, 0, 0, 0), 430, y, 0.002, m=j)
        for x, y0 in ((290, 240), (610, 720), (290, 1200)): en(plan(0.035, 4.8, 0, 0, 0), x, y0, 0.002, m=j)
        for x in (120, 430, 740):
            for y in (90, 390, 570, 870, 1050, 1350): en(cylindre(0.085, 0.02, 0.008), x, y, 0.0, m=M('#a8a294', 0.9)); en(cylindre(0.055, 0.03, 0.0), x, y, 0.0, m=M('#5f5a50', 0.95))
    rendre(f)


# ---------- autour ----------
def feuille_(x, y, r, a, c, z, G, large=0.42, bombe=0.25, m=None):
    """une vraie feuille : bombée, sa nervure en creux, ses plis"""
    n, k = 26, 8; V, F_ = [], []; tordu = G.uniform(-.25, .25)
    for j in range(n + 1):
        u = j / n; w = large * r * math.sin(math.pi * min(1, u ** 0.82)) ** 0.86 * (1 - .18 * u)
        for i in range(-k, k + 1): v = i / k; X = v * w + tordu * r * u * u; V.append((X, (u - .45) * r, bombe * r * math.sin(math.pi * u) * .55 - .20 * r * v * v * large + .035 * r * (abs(v) ** .5) + .010 * r * math.sin(u * 46 - abs(v) * 7) * min(1, abs(v) * 3)))
    q = 2 * k + 1
    for j in range(n):
        for i in range(q - 1): b = j * q + i; F_.append((b, b + 1, b + q + 1, b + q))
    me = bpy.data.meshes.new('fe'); me.from_pydata(V, [], F_); o = bpy.data.objects.new('fe', me); bpy.context.scene.collection.objects.link(o); lisse(o, 180); en(o, x, y, z, 0, 0, a, m=m or M(c, 0.36, 0.35, sousp=0.05)); corne_ = [(0, -.45 * r, 0), (tordu * r * .06, -.2 * r, bombe * r * .30), (tordu * r * .30, .10 * r, bombe * r * .52), (tordu * r * .72, .40 * r, bombe * r * .26)]; w = corne(corne_, [.016 * r, .013 * r, .010 * r, .004 * r], M('#c3d98a', 0.5)); en(w, x, y, z + .008, 0, 0, a); return o
def sapin(x, y, r, G):
    a = G.uniform(0, 90); vert = G.choice(['#2f6b4a', '#275c40', '#3a7a55'])
    for i in range(6): q = r * (1 - i / 6.6); en(cylindre(q, r * .42, 0, 15, q * .30), x, y, r * (.18 + i * .20), 0, 0, a + i * 17, m=M(vert, 0.8, bosse=(9, 0.6))); i % 2 == 0 and [en(boule(q * .20, 16), x + 100 * q * .62 * math.cos(b), y - 100 * q * .62 * math.sin(b), r * (.30 + i * .20), m=NEIGE(), e=(1.3, 1.1, .5)) for b in [G.uniform(0, 6.28) for _ in range(5)]]
    en(boule(r * .13, 24), x, y, r * 1.36, m=NEIGE())
def dehors(nom, l=1400, h=1440, res=1.0):
    f = O / f'bureau-piste_{nom}_dehors.png'; L, H = round(l * res), round(h * res)
    if nom == 'lave':   # un lac de lave : des plaques refroidies flottent dessus
        d, n = cellules(L, H, 150, 41, 60, .95); r = photo('rock_surface', L, H, 2); g = r.mean(2) / r.mean(); v = RNG(6).random(600)[n]; large = 9 + 12 * v + pbruit(L, H, 40, 3, 3) * 16; k = doux(large - 2.2, large + .8, d)[..., None]; haut = doux(0, 16, d - large) * 10 + (g - 1) * 7; c = rgb('#3a2521')[None, None] * ((.75 + .5 * v) * (.6 + .4 * g) * pente(haut, .16, -.5, .55))[..., None]
        t = pbruit(L, H, 90, 12, 5) + doux(16, 0, d) * .30; q = doux(-.12, .42, t)[..., None]; feu = rgb('#c62f0c') * (1 - q) + rgb('#ff9a2e') * q; q = doux(.36, .62, t)[..., None]; feu = feu * (1 - q) + rgb('#ffd878') * q; o = np.roll(np.roll(k, 5, 0), 4, 1); feu = feu * (1 - .35 * np.clip(o - k, 0, 1)); ranger_(feu * (1 - k) + c * k, f); return
    if nom == 'espace':   # le vrai noir de l'espace, ses étoiles nettes ; les planètes viennent de l'atelier
        G = RNG(9); a = np.ones((H, L, 3), 'f4') * rgb('#070a1c') * (1 + np.clip(pbruit(L, H, 700, 3, 4), -.2, .5) * 1.5)[..., None]
        for i in range(1500): x, y, b = int(G.random() * L), int(G.random() * H), G.random() ** 5; c = np.array([[255, 255, 255], [190, 212, 255], [255, 226, 190]][int(G.random() * 3)], 'f4'); a[y, x] = np.maximum(a[y, x], c * (.22 + .78 * b)); b > .35 and [a.__setitem__(((y + u) % H, (x + v) % L), np.maximum(a[(y + u) % H, (x + v) % L], c * b * .75)) for u, v in ((0, 1), (1, 0), (1, 1))]
        scene(l, h, res, 60, soleil=4.2, jour=0.02); T_ = lambda c, d_, s: texture_planete(c, d_, s)
        for x, y, r, c, d_, an in ((92, 300, .62, '#c9b08e', '#8d6f52', 0), (1318, 760, .74, '#d9824a', '#a04a26', 1), (70, 1080, .44, '#a9b4c8', '#6b7790', 0), (1296, 190, .36, '#7fc7c4', '#3d8c96', 0), (700, 1010, 1.05, '#4f86d8', '#e9f1fb', 0), (980, 420, .5, '#c98fd0', '#7e4f96', 2)):
            for v in (-h, 0, h):
                if -160 < y + v < h + 160: en(boule(r, 96), x, y + v, 0, 20, 30, 15, m=T_(c, d_, r)); an and [en(tourner([(r * q0, 0), (r * q1, 0)], 160), x, y + v, 0, 62, 14 * an, 0, m=M(cc, 0.6)) for q0, q1, cc in ((1.35, 1.62, '#e8c9a0'), (1.68, 1.95, '#c79f74'))]
        p2 = TEX / 'piste_espace_astres.png'; rendre(p2); im = np.asarray(Image.open(p2).convert('RGBA'), 'f4'); k = im[..., 3:] / 255; ranger_(a * (1 - k) + im[..., :3] * k, f); return
    scene(l, h, res, 60, transparent=False)
    if nom == 'cahier':
        i = Image.new('RGB', (2 * l, 2 * h), '#23705b'); d = ImageDraw.Draw(i)
        for k in range(0, 2 * l + 1, 72): d.line([(k, 0), (k, 2 * h)], fill='#5fa38c' if k % 360 == 0 else '#3b8570', width=4 if k % 360 == 0 else 2)
        for k in range(0, 2 * h + 1, 72): d.line([(0, k), (2 * l, k)], fill='#5fa38c' if k % 360 == 0 else '#3b8570', width=4 if k % 360 == 0 else 2)
        ff = TEX / 'piste_mat.png'; i.save(ff); plan(14, 14.4, 0, 0, 0, m=matiere_image(ff, 0.72, 0.0))
        for v in (-h, 0, h):   # un bureau d'écolier : ce qui traîne de chaque côté
            crayon(86, 170 + v, 96, '#f0b323', 3.0, .15); gomme(92, 470 + v, 74, 1.3, .72, .36); trombone(70, 660 + v, 30, '#e2574c'); trombone(120, 720 + v, -40, '#c9ccd2'); punaise(80, 880 + v, '#e9b02e'); punaise(128, 935 + v, '#d8343b'); feutre(96, 1160 + v, 84, '#4f2fa0', '#8a63dd', 3.0, .22)
            ciseaux(1318, 230 + v, 92, '#e2574c'); etoile(1290, 560 + v, .30, 12, '#f2c230'); trombone(1330, 660 + v, 70, '#3f8fd8'); crayon(1312, 900 + v, 84, '#2f9e5b', 2.8, .15, '#2f9e5b', False); gomme(1310, 1190 + v, 100, 1.2, .66, .34, '#d8567c'); punaise(1290, 1330 + v, '#2563c9')
            crayon(560, 420 + v, 24, '#2f6fd6', 4.2, .16, '#2f6fd6', False); etoile(930, 300 + v, .36, 30, '#e9583f'); trombone(420, 900 + v, 15, '#f2c230'); punaise(860, 1010 + v, '#2f9e5b'); trombone(640, 1240 + v, 58, '#e2574c'); feutre(980, 1240 + v, -28, '#1d56ad', '#3f8be8', 3.4, .23)
    elif nom == 'neon':
        plan(14, 28.8, 0, 0, 0, m=M('#15102c', 0.16, 1.0))
        for x, w, c in ((178, .10, '#ff4f8f'), (196, .035, '#ffc21f'), (l - 178, .10, '#ff4f8f'), (l - 196, .035, '#ffc21f')): en(plan(w, 28.8, 0, 0, 0), x, 720, 0.002, m=M(c, 0.3, 0.6))
        C = ['#e8405c', '#f2b01f', '#2ea7b8', '#8a5be0']
        for k in range(-1, 13):
            for x in (80, l - 80): y = 60 + 120 * k; en(cylindre(.30, .06, .02), x, y, .03, m=CHROME('#b9c0d0', .2)); en(boule(.235, 48), x, y, .05, m=M(C[k % 4], 0.08, 1.0), e=(1, 1, .55))
        i = Image.new('RGB', (1600, 2880), '#15102c'); d = ImageDraw.Draw(i)   # le bas de la caisse, imprimé ton sur ton
        for k in range(-1, 4):
            y = 960 * k + 480; [d.line([(100 + 90 * q, y - 300 + 70 * q), (800, y + 60 + 70 * q), (1500 - 90 * q, y - 300 + 70 * q)], fill=c, width=w, joint='curve') for q, c, w in ((0, '#2f2570', 26), (1, '#3b2f8c', 12), (2, '#2a2166', 40))]; d.polygon([(800 + u, y - 230 + v) for u, v in astre(5, 120, 50, -math.pi / 2)], fill='#4334a0')
        ff = TEX / 'piste_caisse.png'; i.save(ff); plan(8, 14.4, 0, 0, 0.001, m=matiere_image(ff, 0.3, 0, 100, 0.4))
    elif nom == 'glace':
        ha = np.clip(.5 + pbruit(1400, 1440, 330, 5, 5, .5) * 1.0, 0, 1); plan(14, 14.4, 0, 0, 0, m=releve(tuile('neige', np.ones((8, 8, 3)) * rgb('#e6f1fb')), gris(ha, 'neige_h'), 0.9, 0.9, 0, 1.2)); partout(16, 3, lambda x, y, G, i: sapin(x, y, G.uniform(.42, .66), G), l, 100, (40, 135)); partout(7, 31, lambda x, y, G, i: sapin(200 + x * .72, y, G.uniform(.45, .8), G), l, 100)
        partout(16, 14, lambda x, y, G, i: (en(boule(.2, 24), x, y, 0, 0, 0, G.uniform(0, 180), m=M('#8b97a8', .85, bosse=(5, .8)), e=(G.uniform(.8, 1.5), 1, .8)), en(boule(.16, 24), x - 4, y - 6, .10, m=NEIGE(), e=(1.3, .9, .5))), l, 40)
    elif nom == 'jungle':
        plan(14, 28.8, 0, 0, -1.2, m=M('#16301c', 0.9)); C = ['#2f7a3a', '#3d8f3f', '#256631', '#57a045', '#1f5a34', '#6fae3f']
        partout(210, 5, lambda x, y, G, i: feuille_(x, y, G.uniform(1.3, 2.4), G.uniform(0, 360), C[i % 6], -1.1 + 1.0 * i / 210, G, G.choice([.30, .42, .20])), l, 200); partout(12, 8, lambda x, y, G, i: [en(boule(.13, 20), x + 15 * math.cos(1.2566 * k), y + 15 * math.sin(1.2566 * k), .22, 0, 0, -72 * k, m=M(['#f2578f', '#ff9a3d', '#f6d04a'][i % 3], .45, .2), e=(1.4, .8, .35)) for k in range(5)] and en(boule(.07, 20), x, y, .27, m=M('#fff0b8', .6)), l, 60)
    elif nom == 'bonbon':
        plan(14, 28.8, 0, 0, -.5, m=M('#ff9dbd', 0.5)); C = ['#ff6f9d', '#ffd64f', '#6fcbf0', '#a57be8', '#7ed3a2', '#ffffff', '#ff9d5c']
        for z, n, g in ((-.42, 330, 3), (-.14, 230, 4)): partout(n, g, lambda x, y, G, i: en(boule(G.uniform(.19, .29), 32), x, y, z + G.uniform(-.05, .05), m=M(C[i % 7], 0.10, 1.0, sousp=0.1)), l, 40)
        partout(16, 9, lambda x, y, G, i: (lambda a: [en(boule(.27, 32), x, y, .10, m=M(C[i % 5], .10, 1.0))] + [en(cylindre(.24, .24, 0, 7, .05), x + s * 40 * math.cos(R(a)), y - s * 40 * math.sin(R(a)), .10, 0, -90 * s, a, m=M(C[i % 5], .2, .8)) for s in (-1, 1)])(G.uniform(0, 180)), l, 80)
    elif nom == 'chantier':
        sol('gravel_floor_02', 2, '#e8d3b2', 1.0, 1.0, .9, 1.05); G = random.Random(2)
        for v in (-h, 0, h):
            for x, y, a in ((70, 260, 86), (1326, 980, 95)): en(boite(3.4, .30, .14, .02), x, y + v, .07, 0, 0, a, m=M('#cfa066', .8, bosse=(9, .4))); en(boite(3.1, .28, .14, .02), x + 34, y + 20 + v, .07, 0, 0, a + 4, m=M('#c08f58', .8, bosse=(9, .4)))
            for x, y in ((76, 700), (1310, 420)):
                for k, (dx, dy) in enumerate(((0, 0), (0, 62), (4, 124), (-3, 31), (2, 93))): en(boite(1.05, .56, .34, .04), x + dx, y + dy + v, .17 + (.34 if k > 2 else 0), 0, 0, G.uniform(-6, 6), m=M(['#b4553a', '#a94b33', '#c0634a'][k % 3], .9, bosse=(10, .6)))
            for x, y, r in ((86, 1150, .42), (1312, 1280, .46), (660, 420, .5)): en(tore(r, .07), x, y + v, .07, m=M('#2f6fb0', .4, .4)); en(tore(r * .95, .07), x + 3, y - 2 + v, .20, m=M('#2f6fb0', .4, .4)); en(tore(r * 1.02, .07), x - 2, y + v, .32, m=M('#2f6fb0', .4, .4))
            for x, y, a in ((620, 960, 12), (940, 1000, -24)): en(boite(3.4, .30, .14, .02), x, y + v, .07, 0, 0, a, m=M('#cfa066', .8, bosse=(9, .4)))
            en(cylindre(.62, .06, .02), 1000, 520 + v, .03, m=M('#ffc71f', .35, .5)); en(cylindre(.50, .07, .01), 1000, 520 + v, .04, m=M('#8b929d', .4, metal=.8))
    rendre(f)
def texture_planete(c, d, r):
    m = M(c, 0.85); t = m.node_tree; b = t.nodes['Principled BSDF']; n = t.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = 2.2 / r; n.inputs['Detail'].default_value = 7; n.inputs['Distortion'].default_value = 0.8; k = t.nodes.new('ShaderNodeMapRange'); k.inputs[1].default_value = .42; k.inputs[2].default_value = .60; x = t.nodes.new('ShaderNodeMix'); x.data_type = 'RGBA'; x.inputs[6].default_value = (*lin(c), 1); x.inputs[7].default_value = (*lin(d), 1); t.links.new(n.outputs[0], k.inputs[0]); t.links.new(k.outputs[0], x.inputs[0]); t.links.new(x.outputs[2], b.inputs['Base Color']); return m
