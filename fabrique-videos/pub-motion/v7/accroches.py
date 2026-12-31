"""Les dix ouvertures « milliers d'euros par mois », une par phrase, chacune dans le monde du film qu'elle ouvre. python accroches.py <numéro> <dossier> <images> [échantillons] [échelle %]"""
from pieces import *
import json
P10 = {}   # numéro -> (monde, fonction)
TEMPS = json.loads((ICI / 'temps.json').read_text())   # numéro -> [les milliers, la deuxième partie, la fin] en secondes, lus dans les voix
def ouverture(n, monde):
    def d(f): P10[n] = (monde, f); return f
    return d
def debout(o): o.rotation_euler.x = PI / 2; return o
def pan(l, h, ep, x, y, z, m, parent=None, r=.02): return debout(dalle(l, h, ep, r, .015, m, parent, (x, y, z)))
def tel(clip, h, f, nom, parent=None, m=None):
    """un vrai film de Clap dans un téléphone ; m = la matière du cadre selon le monde"""
    e, va = telephone(clip, h, f, parent, nom)
    if m: e.children[1].data.materials[0] = MAT[m]
    return e, va
def pluie(n, zone, haut, bas, v=5., graine=3, r=.26, m='orpoli', t0=0., devant=None):
    """des pièces qui tombent sans fin dans le vide, en tournant ; montrées à partir de t0"""
    me = moule(r, r * .29, m); g = np.random.default_rng(graine); O = [objet('pl', me) for _ in range(n)]; x = g.uniform(zone[0], zone[1], n); y = g.uniform(zone[2], zone[3], n); ph = g.uniform(0, 1, n); vi = v * g.uniform(.8, 1.35, n); ax = g.normal(0, 1, (n, 3)); ax /= np.linalg.norm(ax, axis=1)[:, None]; w = g.uniform(3, 9, n)
    def va(t):
        for i, o in enumerate(O): d = (t - t0) * vi[i] - ph[i] * (haut - bas) * 1.0; z = haut - d % (haut - bas); o.hide_render = bool(d < 0); o.location = (x[i], y[i], z); o.rotation_mode = 'QUATERNION'; o.rotation_quaternion = Quaternion(Vector(ax[i]), w[i] * t + 6 * ph[i])
    return va
def salon(table=True):
    L = jour(.85); soleil((-5, -7, 8), (0, 0, 0), 2.0); colonnade(-12.6, 12.6, 10, 4.2); dalle(80, 40, .1, .02, .01, 'creme', None, (0, 20, -2.6))
    if table: objet('table', decoupe([rond(5.2, 200)], .4, .08, 4), 'emeraude_m', None, (0, 0, -.21)); anneau(5.14, 5.26, -.30, -.12, 'laiton', None, b=.03, n=220)
    return L
TABLE = lambda: cube(12, 12, 1, (0, 0, -.51))
# ------------------------------------------------ le palace
@ouverture(2, 'palace')
def voisin():
    """la porte du voisin : ça pousse derrière, elle s'ouvre, et les pièces déboulent sur le palier"""
    a, b, fin = TEMPS['2']; to = a - .10; L = jour(.62, ciel=False); C = camera(34, 0); soleil((-4, -9, 8), (0, 0, 1), 1.6); boite((0, 1.6, 4.9), (0, 1.8, 0), 2.2, 2.6, 260, (1., .74, .40)); dalle(40, 24, .1, .02, .01, 'creme', None, (0, -11.8, -.05)); dalle(8, 6, .1, .02, .01, 'emeraude_m', None, (0, 3.2, -.05))
    [dalle(1.4, 1.4, .02, .01, .004, 'emeraude_m', None, (-7.7 + 1.4 * i, -1.2 - 1.4 * j, .003)) for i in range(12) for j in range(8) if (i + j) % 2]
    [pan(7, 9, .34, x, .1, 4.5, 'laquev') for x in (-4.66, 4.66)]; pan(2.34, 4.4, .34, 0, .1, 6.78, 'laquev'); [pan(.05, 9, .06, x + s * .0, -.10, 4.5, 'laiton') for x in (-1.9, 1.9) for s in (1,)]; [pan(5.8, .06, .08, s * 4.86, -.10, 1.25, 'laiton') for s in (-1, 1)]; pan(7, 6, .2, 0, 4.6, 3, 'lcreme')
    ca = objet('cadre', decoupe([[(-1.42, 0), (1.42, 0), (1.42, 4.86), (-1.42, 4.86)], [(-1.16, -.1), (1.16, -.1), (1.16, 4.56), (-1.16, 4.56)]], .30, .05, 3), 'laiton', None, (0, -.08, 0)); debout(ca)
    G = vide('gond', None, (-1.14, -.06, 0)); po = pan(2.26, 4.5, .13, 1.14, 0, 2.28, 'laquev', G); [debout(objet('mou', decoupe([[(-w, -h), (w, -h), (w, h), (-w, h)], [(-w + .05, -h + .05), (w - .05, -h + .05), (w - .05, h - .05), (-w + .05, h - .05)]], .05, .012), 'laiton', G, (1.14, -.07, z))) for w, h, z in ((.82, .72, 3.55), (.82, .80, 1.05))]
    pl = pan(1.62, .40, .05, 1.14, -.09, 2.36, 'laiton', G, .05); te = debout(texte('LE VOISIN', .235, .03, .004, 'jost-800-normal', 'onyx', G, (1.14, -.125, 2.36))); bo = tour(arrondi([(0, 0), (.05, 0), (.05, .12), (.14, .16), (.16, .26), (.10, .34), (0, .36)], .03, 5), 60, 'laiton', G, (2.06, -.06, 2.05), angle=60); debout(bo)
    PH = [tel(VRAIES[k], h, 1.05, f'v{k}', None, 'laiton') for k, h in ((0, 2.0), (1, 1.6), (3, 1.6))]; g = np.random.default_rng(4); pr = TEMPS.get('porte', 1.9)
    ang = lambda t: 0. if t < to else -mel(0, 1.95, rebond((t - to) / .75))
    def pousse(t): return .035 * sum(math.exp(-14 * (t - q)) * abs(math.sin(40 * (t - q))) for q in np.arange(.15, to, .32) if t > q)
    dv = cube(2.3, .12, 4.6, (0, 0, 2.3)); MU = [cube(20, 24, 1, (0, -8, -.5)), cube(.3, 6, 7, (-1.33, 3.2, 3.5)), cube(.3, 6, 7, (1.33, 3.2, 3.5)), cube(3, .3, 7, (0, 3.1, 3.5)), cube(3, .3, 5, (0, .1, 7.15)), cube(8, .3, 9, (-5.2, .2, 4.5)), cube(8, .3, 9, (5.2, .2, 4.5)), dv]
    def bouge(f): t = f / IPS; q = ang(t); return [(dv, (-1.14 + 1.14 * math.cos(q), -.06 + 1.14 * math.sin(q), 2.3), (0, 0, q))]
    va, X, O = verse([(-80 + i // 5, (g.uniform(-.8, .8), g.uniform(.6, 2.6), 4.2 + g.uniform(0, 1.5)), (0, 0, -3), None) for i in range(330)] + [(int((to + .06 + (i / 130) ** 1.2 * (fin - to - .2)) * IPS), (g.uniform(-.75, .75), g.uniform(.5, 1.4), g.uniform(1.9, 2.9)), (g.normal(0, .8), -g.uniform(4, 7.5), g.uniform(.4, 2.6)), None) for i in range(130)], MU, int(fin * IPS) + 8, .25, .075, 'orpoli', 84, bouge, frott=.22)
    F = chemin([(0, (.10, -3.3, 2.35, .0, 0, 2.62, 34, .05)), (to - .12, (.0, -4.6, 2.2, 0, 0, 2.7, 34, -.03)), (to + .9, (.35, -9.4, 1.7, 0, 0, 2.35, 33, -.05)), (b + .4, (-.6, -8.6, 2.6, 0, .5, 2.1, 35, .04)), (fin + .4, (.3, -6.0, 3.2, 0, 1.0, 2.2, 36, -.02))])
    def anim(t):
        va(t); L(1.0 + .12 * t); G.rotation_euler.z = ang(t) - pousse(t); k = max(0, t - to)
        for i, ((e, v), (x, z)) in enumerate(zip(PH, ((0, 3.05), (-.62, 2.35), (.66, 2.5)))): v(t); q = rebond(max(0, k - .15 - .12 * i) / .8); e.location = (x * q, 2.3 - .9 * q + .3 * (i > 0), z - 2.4 * (1 - q) + .06 * math.sin(2.2 * t + i)); e.rotation_euler.z = .25 * math.sin(1.7 * t + 2 * i) - .3 * np.sign(x)
        q = F(t); C(q[:3], q[3:6], q[7], foc=q[6], dec=(0, .06))
    return anim
@ouverture(4, 'palace')
def fontaine(monde='palace'):
    """un téléphone d'où les pièces coulent : elles sortent de la vidéo, tombent et s'empilent"""
    a, b, fin = TEMPS['4' if monde == 'palace' else '1']; g = np.random.default_rng(11)
    if monde == 'palace': L = salon(); C = camera(36, 0); m = 'laiton'; cl = VRAIES[7]; fl = b
    else:
        L = plateau(); C = camera(36, 0); m = 'orpoli'; cl = VRAIES[2]; fl = a - .5; dalle(60, 60, .2, .05, .02, 'onyx', None, (0, 0, -.1)); R = []
        for k, (r, n, x, z, y) in enumerate(((2.7, 40, -2.1, 4.6, 2.6), (1.9, 28, 2.15, 6.4, 2.9), (1.35, 20, 2.6, 3.0, 2.3), (1.0, 14, -3.0, 1.35, 2.0))): V0 = vide('rv', None, (x, y, z)); V0.rotation_euler.x = PI / 2; R.append((roue(r, n, .22, 5, m=('or', 'rose', 'orbrosse', 'or')[k], parent=V0), (-1) ** k * 1.6 / r))
    G, vg = tel(cl, 3.9, 1.08, 'g', None, m); G.location = (0, .55, 2.75); G.rotation_euler.x = -.10; co = objet('pied', decoupe([rond(1.0, 90)], .5, .06, 4), 'creme' if monde == 'palace' else 'laque', None, (0, .55, .25)); anneau(.97, 1.05, .42, .52, m, None, (0, .55, 0), b=.02, n=120)
    n = 330; J = [int(2 + i * 1.6) for i in range(34)] + [int(fl * IPS + (i / (n - 34)) ** 1.25 * (fin - fl + .1) * IPS) for i in range(n - 34)]; J = sorted(J)
    S_ = [(f, (g.uniform(-.75, .75), .18 + g.uniform(-.1, .05), g.uniform(1.5, 4.1)), (g.normal(0, .55), -g.uniform(1.2, 2.9), g.uniform(-.4, 1.2)), None) for f in J]
    va, X, O = verse(S_, [TABLE(), cube(2.5, .35, 4.6, (0, .60, 2.6), (-.10, 0, 0)), cube(1.9, 1.7, .5, (0, .75, .25)), cube(.2, 5, 1.6, (-2.5, -1.2, .8)), cube(.2, 5, 1.6, (2.5, -1.2, .8)), cube(5, .2, 1.1, (0, -3.5, .5))], int(fin * IPS) + 8, .25, .075, 'orpoli', frott=.5)
    F = chemin([(0, (.5, -3.6, 3.5, 0, .3, 3.2, 34, .10)), (fl - .15, (-.5, -5.2, 3.0, 0, .3, 3.1, 34, -.05)), (fl + .9, (1.6, -9.6, 2.1, 0, 0, 2.75, 34, -.05)), (fin + .4, (-1.7, -8.4, 3.7, 0, 0, 2.45, 35, .05))])
    def anim(t):
        va(t); vg(t); L(.4 + .22 * t); G.rotation_euler.z = .14 * math.sin(2.2 * t); G.rotation_euler.x = -.10 + .03 * math.sin(9 * t) * (t > fl)
        if monde != 'palace': [setattr(o.rotation_euler, 'z', w * t * 2) for o, w in R]
        q = F(t); C(q[:3], q[3:6], q[7], foc=q[6], dec=(0, .14))
    return anim
@ouverture(1, 'montre')
def machine(): return fontaine('montre')
@ouverture(8, 'palace')
def betise():
    """une vidéo toute simple, seule sur son plateau d'argent ; et d'un coup, il pleut des pièces"""
    a, b, fin = TEMPS['8']; L = salon(); C = camera(38, 0); A, K = convive(0, None, 2.35); G, vg = tel(VRAIES[1], 3.3, 1.08, 'g', None, 'laiton'); g = np.random.default_rng(5); n = 330; J = sorted(int((b + (i / n) ** 1.1 * (fin - b)) * IPS) for i in range(n))
    va, X, O = verse([(f, (g.normal(0, 1.35), g.normal(-.4, 1.1), 7.4 + g.uniform(0, 1.2)), (g.normal(0, .4), g.normal(0, .4), -g.uniform(3, 6)), None) for f in J], [TABLE(), cube(2.2, .3, 3.7, (0, .05, 2.0)), cube(3.9, 3.9, .14, (0, 0, .07))], int(fin * IPS) + 8, .25, .075, frott=.5)
    F = chemin([(0, (-1.9, -6.0, 1.6, 0, 0, 1.9, 38, -.10)), (b - .1, (.9, -5.6, 2.3, 0, 0, 2.15, 38, .05)), (b + .8, (.2, -8.9, 2.2, 0, 0, 2.7, 35, .04)), (fin + .4, (-1.6, -7.8, 3.8, 0, 0, 2.2, 36, -.04))])
    def anim(t):
        va(t); vg(t); L(.4 + .2 * t); souleve(K, .12 + t * 1.15); q = rebond((t + .05) / .8); G.location = (0, .05, .35 + 1.85 - .5 * (1 - q) + .04 * math.sin(3 * t)); G.rotation_euler = (0, 0, -.9 * (1 - q) + .16 * math.sin(2.4 * t)); q = F(t); C(q[:3], q[3:6], q[7], foc=q[6], dec=(0, .15))
    return anim
@ouverture(6, 'palace')
def masque():
    """les pièces jaillissent autour du téléphone ; un loup d'or tombe et le masque : on ne verra pas son visage"""
    a, b, fin = TEMPS['6']; L = salon(); C = camera(38, 0); G, vg = tel(VRAIES[0], 3.7, 1.05, 'g', None, 'laiton'); g = np.random.default_rng(6); n = 330; J = sorted(int((i / n) ** 1.1 * fin * IPS) for i in range(n))
    va, X, O = verse([(f, (.35 * math.cos(q) * 3.4, .9 + .35 * math.sin(q) * 1.2, .5), (g.normal(0, 1.5), -g.uniform(.6, 3.2), g.uniform(7.5, 10.5)), None) for f, q in zip(J, g.uniform(0, TAU, n))], [TABLE(), cube(2.4, .3, 4.2, (0, .1, 2.2))], int(fin * IPS) + 8, .25, .075, frott=.5)
    u = np.linspace(0, TAU, 160, endpoint=False); lo = []   # le contour du loup : large, relevé aux pointes, creusé au nez
    for q in u: x = 1.62 * math.copysign(abs(math.cos(q)) ** .75, math.cos(q)); y = .62 * math.sin(q) + .30 * abs(x / 1.62) ** 2.2 + (.42 * math.exp(-(x / .26) ** 2) if math.sin(q) < 0 else -.16 * math.exp(-(x / .32) ** 2)); lo.append((x, y))
    oe = lambda s: [(s * .70 + .40 * math.cos(q), .10 + .20 * math.sin(q) + s * .14 * math.cos(q)) for q in np.linspace(0, TAU, 60, endpoint=False)]; M = vide('loup'); lp = objet('loup', decoupe([lo, oe(1), oe(-1)], .14, .05, 4, 50), 'orsatin', M); debout(lp)
    for s in (1, -1): debout(objet('ourlet', decoupe([[(s * .70 + 1.20 * (x - s * .70), .10 + 1.22 * (y - .10)) for x, y in oe(s)], [(s * .70 + 1.02 * (x - s * .70), .10 + 1.02 * (y - .10)) for x, y in oe(s)]], .08, .025, 3, 50), 'laiton', M, (0, -.09, 0)))
    [debout(objet('perle', diamant_('nuit') if False else decoupe([rond(.045, 20)], .06, .02, 3), 'laiton', M, (x * .93, -.08, y * .93))) for x, y in lo[::5]]
    F = chemin([(0, (1.6, -5.8, 1.5, 0, 0, 2.5, 36, .10)), (a + .4, (-.7, -9.2, 2.2, 0, 0, 2.9, 34, -.04)), (b + .35, (.5, -6.6, 2.9, 0, 0, 3.0, 36, .03)), (fin + .4, (-.4, -5.6, 3.1, 0, 0, 3.05, 36, -.03))])
    def anim(t):
        va(t); vg(t); L(.4 + .2 * t); q = rebond(t / .7 + .2); G.location = (0, .1, 2.3 - 1.2 * (1 - q)); G.rotation_euler = (0, 0, .14 * math.sin(2.2 * t)); k = (t - b - .05) / .45; M.location = (0, -.32, 3.15 + 6.5 * (1 - entre(k, 2)) + (.10 * math.exp(-7 * (t - b - .5)) * math.sin(34 * (t - b - .5)) if k > 1 else 0)); M.rotation_euler = (-1.2 * (1 - k01(k)), .5 * (1 - k01(k)), .14 * math.sin(2.2 * t)); [setattr(o, 'hide_render', k < 0) for o in M.children]
        q = F(t); C(q[:3], q[3:6], q[7], foc=q[6], dec=(0, .13))
    return anim
# ------------------------------------------------ la demande
def joaillier(sol_=True):
    L = nuit(force=1.25); L(.6); boite((-5.5, -8, 6.5), (0, 0, 1.6), 3.5, 3.5, 1500, (1., .80, .52)); boite((6, -5, 3), (0, 0, 1.6), 1.2, 4, 700, (1., .86, .66))
    if sol_: dalle(60, 60, .2, .05, .02, 'nuit', None, (0, 0, -.62))
    po, vp, gg = poussiere(260, .02, 'platine', 3); Q = np.stack([gg.uniform(-9, 9, 260), gg.uniform(1, 9, 260), gg.uniform(0, 12, 260)], 1); return L, lambda t: vp(Q + np.array((0, 0, 1)) * (.25 * t))
@ouverture(3, 'demande')
def ecrin():
    """l'écrin s'ouvre comme une fleur : un geyser de pièces, et la vidéo monte au milieu"""
    a, b, fin = TEMPS['3']; L, vp = joaillier(); C = camera(38, 0); K, ouvre = coffret(); G, vg = tel(VRAIES[4], 3.1, 1.1, 'g', None, 'platine'); g = np.random.default_rng(8); n = 330; J = sorted(int((.10 + (i / n) ** 1.25 * (fin - .2)) * IPS) for i in range(n))
    va, X, O = verse([(f, (g.uniform(-.55, .55), g.uniform(-.55, .55), .75), (g.normal(0, 1.7), g.normal(-.5, 1.5), g.uniform(6.8, 10.)), None) for f in J], [cube(30, 30, 1, (0, 0, -1.02)), cube(2.6, 2.6, .9, (0, 0, -.05)), cube(1.9, .25, 3.4, (0, .1, 3.1))], int(fin * IPS) + 8, .24, .072, frott=.5)
    F = chemin([(0, (1.2, -6.2, 1.8, 0, 0, 1.6, 36, .12)), (1.1, (-1.2, -9.6, 1.9, 0, 0, 2.7, 34, -.05)), (b, (.9, -8.0, 2.6, 0, 0, 2.9, 35, .04)), (fin + .4, (-.7, -6.4, 3.2, 0, 0, 3.0, 36, -.03))])
    def anim(t):
        va(t); vg(t); vp(t); L(.6 + .3 * t); ouvre(.35 + t / .55, .06); q = rebond((t - .12) / .8); G.location = (0, .1, mel(-.6, 2.9, min(1.06, q)) + .06 * math.sin(2.5 * t)); G.rotation_euler = (0, 0, -3.0 * (1 - min(1, q)) + .18 * math.sin(2.1 * t)); G.scale = (mel(.35, 1, min(1, q)),) * 3; q = F(t); C(q[:3], q[3:6], q[7], foc=q[6], dec=(0, .12))
    return anim
@ouverture(5, 'demande')
def soirs(monde='demande'):
    """les vidéos défilent comme sur ton téléphone le soir ; puis une pluie d'or les traverse"""
    a, b, fin = TEMPS['5' if monde == 'demande' else '10']; ta = b - .1 if monde == 'demande' else a - .5; C = camera(38, 0); H_ = 4.3
    if monde == 'demande': L, vp = joaillier(False); m = 'platine'; CL = [VRAIES[k] for k in (3, 0, 1, 2, 5, 4, 7, 3, 1)]
    else: L = plateau(force=1.35); vp = lambda t: None; m = 'orpoli'; CL = [VRAIES[k] for k in (0, 5, 3, 4, 1, 2, 7, 0, 5)]
    T_ = [tel(c, 3.7, 1.08, f's{k}', None, m) for k, c in enumerate(CL)]; p1 = pluie(150, (-4.2, 4.2, .9, 6), 9, -7, 6.5, 3, .34, t0=ta); p2 = pluie(120, (-4.4, 4.4, -4.5, -.9), 9, -8, 7.5, 9, .30, t0=ta + .1) if monde != 'demande' else pluie(26, (-2.3, 2.3, -3.8, -1.2), 7, -6, 7.5, 9, .22, t0=ta + .1); pas = .5 if monde == 'demande' else .4687; R = []
    if monde != 'demande':
        for s in (-1, 1): V0 = vide('rv', None, (s * 1.62, .5, 0)); V0.rotation_euler.y = PI / 2; R.append(roue(4.9, 60, .24, 8, m='or', parent=V0)); W = vide('rw', None, (s * 3.0, 1.6, 1.2)); W.rotation_euler.y = PI / 2 - .5 * s; R.append(roue(2.2, 30, .2, 5, m='rose', parent=W))
    F = chemin([(0, (1.3, -7.0, -.4, 0, 0, .2, 38, .10)), (ta, (-.9, -7.6, .3, 0, 0, .1, 38, -.05)), (ta + .8, (.5, -9.2, .6, 0, 0, .3, 36, .04)), (fin + .4, (-1.2, -7.6, -.3, 0, 0, .2, 38, -.05))])
    if monde != 'demande': F = chemin([(0, (1.3, -7.4, -.4, 0, 0, .2, 38, .10)), (ta, (-1.6, -9.4, .4, 0, 0, .3, 36, -.05)), (ta + .7, (2.2, -14.2, 1.2, 0, 0, .9, 34, .05)), (fin + .4, (-2.4, -12.0, -.6, 0, 0, .7, 34, -.05))])
    def anim(t):
        n = t / pas; k = int(n); q = k + sort((n - k) / .55, 3); L(.6 + .3 * t); vp(t); p1(t); p2(t)
        for i, (e, v) in enumerate(T_):
            v(t + .21 * i); d = i - (q % len(T_)); d = (d + 3.5) % len(T_) - 3.5
            if monde == 'demande': e.location = (.10 * math.sin(3 * t + i), .16 * d * d, d * -H_ * -1 * -1); e.rotation_euler = (.13 * d, 0, .10 * math.sin(2 * t + i))
            else: an = d * TAU / len(T_); e.location = (0, .5 + 5.2 - 5.2 * math.cos(an) - .5, -5.2 * math.sin(an)); e.rotation_euler = (-an, 0, 0)
            [setattr(o, 'hide_render', abs(d) > 2.6) for o in e.children]
        for j, r_ in enumerate(R): r_.rotation_euler.z = (q * TAU / len(T_)) * (1 if j % 2 == 0 else -2.1)
        c = F(t); C(c[:3], c[3:6], c[7], foc=c[6], dec=(0, .05))
    return anim
@ouverture(10, 'montre')
def defile(): return soirs('montre')
@ouverture(7, 'demande')
def ronde():
    """qui gagne ? un point d'interrogation d'or sort du trésor, les petites vidéos tournent autour"""
    a, b, fin = TEMPS['7']; L, vp = joaillier(); C = camera(38, 0); g = np.random.default_rng(9); PT = [tel(VRAIES[k % 6], 1.55, 1.05, f'r{k}', None, 'platine') for k in range(7)]; Q_ = vide('q'); te = debout(texte('?', 4.9, .60, .08, 'playfair-display-800-normal', 'orpoli', Q_)); n = 330; ac = 140
    va, X, O = verse([(-60 + i // 4, (g.normal(0, .6), g.normal(0, .6), 3.5 + g.uniform(0, 1)), (0, 0, -3), None) for i in range(ac)] + [(int(a * IPS + i * (fin - a) * IPS / (n - ac)), (g.normal(0, 1.5), g.normal(-.2, 1.2), 8.6), (g.normal(0, .3), g.normal(0, .3), -4), None) for i in range(n - ac)], [cube(30, 30, 1, (0, 0, -1.02))], int(fin * IPS) + 8, .25, .075, avant=70, frott=.6)
    F = chemin([(0, (-1.6, -7.2, .9, 0, 0, 2.6, 36, -.10)), (a, (1.0, -9.8, 1.8, 0, 0, 2.7, 34, .04)), (fin + .4, (-1.2, -8.4, 3.2, 0, 0, 2.6, 35, -.04))])
    def anim(t):
        va(t); vp(t); L(.6 + .3 * t); q = rebond((t + .06) / .8); Q_.location = (0, .1, mel(-1.6, 3.75, min(1.05, q)) + .08 * math.sin(2.6 * t)); Q_.rotation_euler.z = .35 * math.sin(2.0 * t) - 2.6 * (1 - min(1, q))
        for k, (e, v) in enumerate(PT): an = TAU * k / 7 + 1.25 * t; s = sort((t - .05 * k + .15) / .7); r = 2.65 * (2.0 - s); v(t + .3 * k); e.location = (r * math.cos(an) * .92, r * math.sin(an) * .9, 1.45 + .30 * math.sin(an + .6) + .1 * math.sin(3 * t + k)); e.rotation_euler = (0, .10 * math.sin(an), .30 * math.cos(an))
        c = F(t); C(c[:3], c[3:6], c[7], foc=c[6], dec=(0, .10))
    return anim
@ouverture(9, 'montre')
def balance():
    """la balance : d'un côté les pièces s'entassent, de l'autre il n'y a rien"""
    a, b, fin = TEMPS['9']; L = plateau(); C = camera(38, 0); dalle(60, 60, .2, .05, .02, 'onyx', None, (0, 0, -.1)); tour(arrondi([(0, 0), (1.15, 0), (1.15, .16), (.9, .34), (.28, .50), (.16, .9), (.13, 3.0), (.22, 3.2), (.13, 3.4), (.12, 5.5), (.24, 5.75), (0, 6.15)], .04, 4), 90, 'orpoli', None, (0, .5, 0)); FL = vide('fleau', None, (0, .5, 5.55)); LB = 1.85; debout(objet('bras', decoupe([[(-LB - .12, -.02), (-.9, .06), (0, .26), (.9, .06), (LB + .12, -.02), (LB + .12, -.12), (.9, -.10), (0, -.12), (-.9, -.10), (-LB - .12, -.12)]], .16, .035, 3), 'or', FL)); co = anneau(.0001, .20, -.16, .16, 'rubis', FL, b=.03, n=60); debout(co)
    PL = []
    for s in (-1, 1):
        P = vide('plat'); tour([(0, 0), (.75, .03), (1.18, .20), (1.24, .20), (1.24, .15), (.78, -.05), (0, -.08)], 120, 'orpoli', P, angle=50); [fil([(1.18 * math.cos(q), 1.18 * math.sin(q), .19), (0, 0, 2.55)], .018, 'or', P) for q in (PI / 6, 5 * PI / 6, 3 * PI / 2)]; PL.append(P)
    G, vg = tel(VRAIES[0], 1.55, 1.1, 'g1'); G2, vg2 = tel(VRAIES[6], 1.55, .0, 'g2'); g = np.random.default_rng(12); n = 260; J = sorted(int((.05 + (i / n) ** 1.15 * (fin - .15)) * IPS) for i in range(n))
    ic = lambda t: .30 * rebond((t - .25) / 1.1) + .10 * k01(t, 1.2, fin); po = lambda s, t: (s * LB * math.cos(ic(t)), .5, 5.52 - 2.55 - s * LB * math.sin(ic(t)) * (-1))
    fd = tour([(0, 0), (.75, .03), (1.18, .20), (1.24, .20), (1.24, .15), (.78, -.05), (0, -.08)], 40, 'orpoli', None); fd.name = 'fond'; fd.hide_render = True; bo = [cube(.10, 1.0, .5, (0, 0, 0)) for _ in range(0)]
    def bouge(f): p = po(-1, max(0, f / IPS)); return [(fd, p, (0, 0, 0))]
    va, X, O = verse([(f, (-LB * .97 + g.normal(0, .30), .5 + g.normal(0, .30) - .1, 7.6), (0, 0, -g.uniform(3, 5)), None) for f in J], [cube(30, 30, 1, (0, 0, -.51)), fd], int(fin * IPS) + 8, .21, .064, 'orpoli', 0, bouge, frott=.7)
    F = chemin([(0, (-1.9, -5.6, 3.2, -1.5, .5, 3.6, 36, .08)), (a + .3, (-.6, -8.4, 2.8, -.5, .5, 3.5, 36, -.03)), (b, (.4, -10.4, 3.4, 0, .5, 3.7, 35, .02)), (fin + .4, (1.4, -8.6, 4.1, .25, .5, 3.8, 37, .05))])
    def anim(t):
        va(t); vg(t); vg2(0); L(.5 + .3 * t); FL.rotation_euler.y = -ic(t); 
        for s, P, e in ((-1, PL[0], G), (1, PL[1], G2)): p = po(s, t); P.location = p; e.location = (p[0], p[1] + .15, p[2] + .98); e.rotation_euler = (-.08, 0, .16 * math.sin(2 * t + s))
        c = F(t); C(c[:3], c[3:6], c[7], foc=c[6], dec=(0, .13))
    return anim
if __name__ == '__main__':
    n = int(sys.argv[1]); monde, fn = P10[n]; neuf(); matieres(); bijoux(); palace(); reglage(int(sys.argv[4]) if len(sys.argv) > 4 else 8, int(sys.argv[5]) if len(sys.argv) > 5 else 100, flou=not os.environ.get('NET')); t = time.time(); anim = fn(); print('décor', round(time.time() - t, 1), 's', flush=True); im = sys.argv[3]
    calcule(anim, range(*map(int, im.split('-'))) if '-' in im else [int(x) for x in im.split(',')], sys.argv[2])
