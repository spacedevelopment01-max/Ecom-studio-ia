"""« Le palace » : on sonne, et un grand hôtel se construit autour de vous pour vous servir votre vidéo. python palace.py <plan> <dossier> <images> [échantillons] [échelle %]"""
import os, sys, time; from grandhotel import *
T = 60 / 140.3; PLANS = {}
def plan(a, b):
    def d(f): PLANS[f.__name__] = (a, b, f); return f
    return d
@plan(0, 7)
def sonne():
    """la sonnette, de tout près ; la caméra en fait le tour ; une bille d'or tombe sur le bouton"""
    L = jour(.75, ciel=False); C = camera(50, 2.4); G, dm, B = sonnette(); soleil((-4, -3, 5), (0, 0, 0), 1.6); s = objet('comptoir', decoupe([rond(9, 160)], .3, .05), 'emeraude_m', None, (0, 0, -.16)); bi = tour([(.15 * math.sin(a), -.15 * math.cos(a)) for a in np.linspace(0, PI, 30)], 64, 'laiton', None, angle=80); po, vp, g = poussiere(120, .012, 'laiton', 3); Q = np.stack([g.uniform(-4, 4, 120), g.uniform(-3, 5, 120), g.uniform(.2, 4, 120)], 1)
    F = chemin([(0, (-1.05, -1.75, .75, .15, -.55, .80, 62, .20)), (1.8, (1.5, -2.3, 1.05, 0, -.2, .75, 50, -.10)), (3.6, (3.0, -3.4, 1.5, 0, 0, .72, 46, .08)), (5.2, (1.2, -4.1, 2.6, 0, 0, .85, 44, -.08)), (7, (.0, -2.7, 4.3, 0, 0, 1.2, 40, 0))])
    def anim(t):
        x = t / T; q = F(x); L(.5 + .35 * t); k = k01(x, 5.7, 7); bi.hide_render = x < 5.7; bi.location = (0, 0, mel(6.2, 1.62, k * k)); vp(Q + np.array((.1, 0, -.15)) * t); C(q[:3], q[3:6], q[7], foc=fmt(q[6], q[6] * .92), net=(0, -.9, .8) if x < 3 else (0, 0, 1.1), f=mel(2.0, 3.4, k01(x, 0, 5)), dec=fmt((0, .06), (0, .06)))
    return anim
@plan(7, 18)
def hall():
    """au coup de sonnette, le palace se construit : le sol se retourne dalle par dalle, les colonnes montent, les arches se ferment, le lustre se déploie"""
    L = jour(.85); C = camera(24, 0); soleil((-8, -6, 14), (0, 0, 0), 2.6); G, dm, B = sonnette(e=.62); bi = tour([(.10 * math.sin(a), -.10 * math.cos(a)) for a in np.linspace(0, PI, 24)], 48, 'laiton', None, angle=80); DA = []; g = np.random.default_rng(5); R0 = .95; tour(arrondi([(0, -.2), (R0 + .12, -.2), (R0 + .12, .0), (0, .0)], .03), 120, 'laiton', None)
    NB = (10, 12, 20, 24, 28, 32, 36, 40, 44)
    for k, n in enumerate(NB):
        r0 = 1.10 + 1.42 * k; r1 = r0 + 1.36; a = TAU / n; me = {}; P = [(x - (r0 + r1) / 2, y) for x, y in secteur(r0, r1, -a / 2, a / 2, .03, 8)]
        for m in ('creme', 'emeraude_m'): me[m] = decoupe([P], .16, .025, 2, 50)
        for i in range(n): m = 'emeraude_m' if (i + k) % 2 else 'creme'; o = objet('dalle', me[m], m, None); o.rotation_mode = 'XYZ'; DA.append((o, i * a, (r0 + r1) / 2, .10 + .46 * k + .30 * abs(math.sin(i * a * 1.5 + k)) + .1 * g.random()))
        an = anneau(r1, r1 + .055, -.08, .003, 'laiton', None, b=.008, n=160); DA.append((an, None, 0, .5 + .46 * k))
    CO = []; RC, HC = 10.2, 7.0; mc = colonne(.55, HC, 'emeraude_m')
    for i in range(12):
        a = PI / 12 + i * PI / 6; c = mc if i == 0 else vide('c'); [setattr(objet('p', o.data, None, c, o.location), 'rotation_euler', o.rotation_euler) for o in mc.children] if i else None; c.location = (RC * math.cos(a), RC * math.sin(a), 0); c.rotation_euler.z = a; j = min(i, 11 - i); CO.append((c, 4.0 + .16 * ((i * 5) % 12)))
    AR = []; ra = RC * math.sin(PI / 12); arc = [(ra * math.cos(q), ra * math.sin(q)) for q in np.linspace(0, PI, 40)] + [(.80 * ra * math.cos(q), .80 * ra * math.sin(q)) for q in np.linspace(PI, 0, 40)]; bo = [(.80 * ra * math.cos(q), .80 * ra * math.sin(q)) for q in np.linspace(0, PI, 40)] + [(.76 * ra * math.cos(q), .76 * ra * math.sin(q)) for q in np.linspace(PI, 0, 40)]; m1, m2 = decoupe([arc], .85, .03, 2, 50), decoupe([bo], .95, .01, 2, 50); cle_ = decoupe([[(-.24, -.1), (.24, -.1), (.34, .75), (-.34, .75)]], 1.05, .04)
    for i in range(12):
        a = i * PI / 6; e = vide('arc', None, (RC * math.cos(PI / 12) * math.cos(a), RC * math.cos(PI / 12) * math.sin(a), HC + .1)); e.rotation_euler = (PI / 2, 0, a + PI / 2); objet('a', m1, 'creme', e); objet('b', m2, 'laiton', e); objet('k', cle_, 'laiton', e, (0, .8 * ra, 0)); AR.append((e, 5.6 + .14 * ((i * 7) % 12)))
    zt = HC + .1 + ra; EN = tour(arrondi([(RC - .6, 0), (RC + .7, 0), (RC + .7, 1.3), (RC - .9, 1.3), (RC - .9, 1.05), (RC - .6, .8)], .06), 160, 'creme', None, (0, 0, zt), True, 50); E2 = [anneau(RC - .95 + .28 * k, RC - .86 + .28 * k, 1.2 - .95 * k, 1.36 - .95 * k, 'laiton', EN, b=.02) for k in range(2)]; NE = []
    for i in range(24): a = i * TAU / 24; o = fil([((RC - .8) * math.cos(q) ** .9, 0, 6.2 * math.sin(q)) for q in np.linspace(0, 1.36, 26)], .09, 'laiton', None, (0, 0, zt + 1.3)); o.rotation_euler.z = a; NE.append(o)
    for z, r in ((2.1, 9.0), (4.1, 7.2)): NE.append(anneau(r - .06, r + .06, -.05, .05, 'laiton', None, (0, 0, zt + 1.3 + z)))
    LU = vide('lustre', None, (0, 0, 9.6)); ET = []
    for j, (r, z, n) in enumerate(((3.1, -2.6, 24), (2.35, -1.7, 18), (1.6, -.9, 12), (.95, -3.3, 10))):
        e = vide('etage', LU); anneau(r - .09, r + .09, -.05, .07, 'laiton', e, b=.03, n=128)
        for i in range(n):
            a = TAU * i / n; x_, y_ = r * math.cos(a), r * math.sin(a); tour([(.045, 0), (.045, .34)], 12, 'lcreme', e, (x_, y_, .05)); am = tour([(0, .36), (.055, .42), (.045, .52), (0, .66)], 12, 'ampoule', e, (x_, y_, .05))
            for q in range(3): d = diamant('eclat', e, (x_, y_, -.20 - .22 * q), .085 + .02 * (q == 2)); d.rotation_euler = (PI / 2 * (q % 2), 0, a)
        ET.append((e, z, j))
    ax = tour([(.06, -3.4), (.06, 9)], 16, 'laiton', LU); st = []
    for i in range(15): o = dalle(8.4 - .12 * i, .72, .34, .06, .02, 'creme' if i % 2 else 'blanc_m', None, (0, 12.2 + .62 * i, .17 + .34 * i)); st.append((o, .17 + .34 * i, 5.0 + .17 * i))
    po, vp, gg = poussiere(300, .022, 'laiton', 8); an_ = gg.uniform(0, TAU, 300); vr = gg.uniform(1, 9, 300); vz = gg.uniform(2, 9, 300); brume(14, 60, k=.7)
    F = chemin([(0, (0, -.35, 2.2, 0, 0, .4, 26, 0)), (1.2, (.4, -1.2, 5.4, 0, 0, 0, 24, .10)), (3.0, (2.6, -3.8, 10.8, 0, .6, 0, 23, .34)), (5.2, (6.0, -5.2, 5.6, -.6, 1.2, 1.8, 22, .10)), (7.4, (3.2, -8.0, 1.5, 0, 1.5, 4.0, 21, -.05)), (9.4, (-1.6, -7.6, 1.1, 0, .4, 5.6, 20, -.10)), (11, (-3.0, -5.4, 1.5, 0, 0, 6.6, 20, -.04))]); FV = chemin([(0, (0, -.35, 3.0, 0, 0, .4, 26, 0)), (1.2, (.4, -1.2, 7.0, 0, 0, 0, 24, .10)), (3.0, (2.0, -3.4, 13.5, 0, .4, 0, 24, .34)), (5.2, (5.4, -6.4, 7.0, -.4, 1.2, 2.6, 23, .10)), (7.4, (2.6, -8.8, 1.7, 0, 1.5, 5.0, 23, -.05)), (9.4, (-1.4, -8.6, 1.2, 0, .4, 6.3, 23, -.08)), (11, (-2.4, -6.6, 1.5, 0, 0, 7.0, 23, -.04))])
    def anim(t):
        x = t / T; L(.4 + .12 * t); B.location.z = -.10 * math.exp(-7 * t); dm.rotation_euler.x = .03 * math.exp(-5 * t) * math.sin(70 * t); bi.location = (.9 * t, -.7 * t, 1.0 + 5.2 * t - 7 * t * t); bi.hide_render = t > 1.0
        for o, a, r, x0 in DA:
            k = (x - x0) * T
            if a is None: e = max(.001, sort(k / .3)); o.scale = (.9 + .1 * e, .9 + .1 * e, 1); o.hide_render = k < 0; continue
            o.hide_render = k < 0; e = rebond(max(0, k) / .85); o.rotation_euler = (0, PI * (1 - e), a); z = 1.5 * math.sin(PI * k01(k, 0, .34)); o.location = (r * math.cos(a), r * math.sin(a), -.08 + z)
        for c, x0 in CO: k = (x - x0) * T; c.hide_render = False; [setattr(o, 'hide_render', k < 0) for o in c.children]; c.location.z = -8.0 * (1 - rebond(max(0, k) / .9))
        for e, x0 in AR: k = (x - x0) * T; [setattr(o, 'hide_render', k < 0) for o in e.children]; s = max(.01, rebond(max(0, k) / .8)); e.scale = (1, s, 1)
        k = sort((x - 6.6) / 1.6, 3); EN.location.z = zt + 9 * (1 - k); EN.hide_render = x < 6.6; [setattr(o, 'hide_render', x < 6.6) for o in E2]
        for i, o in enumerate(NE): e = max(.01, sort((x - 7.4 - .05 * (i % 6)) / 1.4, 3)); o.scale = (e, e, e); o.hide_render = x < 7.4
        LU.location.z = 9.6 + 9 * (1 - sort((x - 5.8) / 2.2, 3)); LU.rotation_euler.z = 2.2 * (1 - sort((x - 6) / 4.5, 2)) + .2 * t
        for e, z, j in ET: q = rebond(max(0, (x - 7.2 - .45 * j) * T) / .9); e.location.z = z * q; s = mel(.18, 1, q); e.scale = (s, s, 1); e.rotation_euler.z = (-1) ** j * 1.6 * (1 - q)
        for o, z, x0 in st: k = (x - x0) * T; o.hide_render = k < 0; o.location.z = z - 1.6 * (1 - rebond(max(0, k) / .7))
        k = max(0, x - .0) * T; m = 1 - math.exp(-1.6 * k); vp(np.stack([(.6 + vr * m) * np.cos(an_ + .3 * k), (.6 + vr * m) * np.sin(an_ + .3 * k), .6 + vz * m - .35 * k * k], 1)); q = (FV if h_.V else F)(x); C(q[:3], q[3:6], q[7], foc=q[6])
    return anim
VRAIES = [('dessin', 14, 72), ('quiz', 0, 72), ('dossier', 0, 72), ('peur', 0, 56), ('etsi', 0, 60), ('carte', 0, 72), ('film', 850, 930), ('course2', 0, 90), ('film', 500, 590)]   # de vraies vidéos faites par Clap
POL = 'limelight-400-normal'
def cle(parent=None, m='laiton', e=1., cache={}):
    """une clé de palace, pendue par son anneau : l'origine est au crochet"""
    G = vide('cle', parent); G.scale = (e,) * 3
    for a in range(3): q = PI / 2 + a * TAU / 3 + PI; o = anneau(.13, .21, -.03, .03, m, G, (.17 * math.cos(q + PI), 0, -.33 + .17 * math.sin(q + PI)), b=.02, n=40); o.rotation_euler.x = PI / 2
    tour([(.05, 0), (.05, -1.0), (.0, -1.03)], 20, m, G, (0, 0, -.50)); [tour(arrondi([(0, 0), (.09, 0), (.09, .06), (0, .06)], .02), 24, m, G, (0, 0, z)) for z in (-.62, -.78)]; objet('panneton', decoupe([[(0, 0), (.30, 0), (.30, .12), (.18, .12), (.18, .18), (.30, .18), (.30, .32), (0, .32)]], .07, .012), m, G, (.02, .0, -1.46)).rotation_euler.x = PI / 2; return G
def copie(G, parent):
    """le même objet, sans recopier sa matière ni sa forme"""
    e = vide('c', parent); e.scale = G.scale
    for o in G.children:
        if o.type == 'EMPTY': c = copie(o, e); c.location = o.location; c.rotation_euler = o.rotation_euler
        else: c = objet('p', o.data, None, e, o.location); c.rotation_euler = o.rotation_euler; c.scale = o.scale
    return e
@plan(18, 24)
def cles():
    """le mur des clés : un thème par clé ; la caméra file le long du mur, une clé se décroche et vient à nous"""
    L = jour(.85, ciel=False); C = camera(38, 2.8); soleil((-6, -8, 7), (0, 0, 0), 2.0); TH = 'ANTIQUITÉ|OCÉANS|MYSTÈRES|SPORT|VOLCANS|CONTES|VILLES|RECORDS|CINÉMA|ANIMAUX|HISTOIRE|SCIENCE|MUSIQUE|MYTHES|CUISINE|DINOSAURES|LIVRES|PEUR|VOITURES|ESPACE|HUMOUR|PLANTES|AVIATION|LOIS|PAYS|MOYEN ÂGE|NOSTALGIE|ARGENT|MODE|JEUX VIDÉO|PSYCHO|SKETCHS'.split('|'); nx, nz, dx, dz = 8, 4, 1.72, 2.15
    mu = dalle(nx * dx + 9, nz * dz + 5, .3, .05, .02, 'laquev', None, (0, .32, 0)); mu.rotation_euler.x = PI / 2; arc = lambda r, h, n=24: [(r * math.cos(q), h + r * math.sin(q)) for q in np.linspace(0, PI, n)] + [(-r, -h - .25), (r, -h - .25)]; ca = decoupe([arc(.76, .42), arc(.68, .42)], .22, .03, 3, 50); fo = decoupe([arc(.69, .42)], .04, .005); K0 = cle(); K = []; g = np.random.default_rng(2)
    for i, mot in enumerate(TH):
        x, z = (i % nx - (nx - 1) / 2) * dx, ((nz - 1) / 2 - i // nx) * dz; c = objet('cadre', ca, 'laiton', None, (x, .10, z)); c.rotation_euler.x = PI / 2; f = objet('fond', fo, 'emeraude_m', None, (x, .17, z)); f.rotation_euler.x = PI / 2; cr = tour(arrondi([(0, 0), (.05, 0), (.05, .22), (.08, .22), (.08, .26), (0, .26)], .01), 20, 'laiton', None, (x, .15, z + .72)); cr.rotation_euler.x = PI / 2
        k = K0 if i == 0 else copie(K0, None); k.location = (x, -.02, z + .72); K.append((k, x, z)); pl = dalle(1.28, .30, .06, .06, .012, 'lcreme', None, (x, .02, z - .92)); pl.rotation_euler.x = PI / 2; pb = dalle(1.36, .38, .05, .09, .012, 'laiton', None, (x, .04, z - .92)); pb.rotation_euler.x = PI / 2; t_ = texte(mot, min(.20, 1.55 / len(mot)), .02, .002, 'jost-800-normal', 'encre', None, (x, -.02, z - .92)); t_.rotation_euler.x = PI / 2
    [setattr(dalle(nx * dx + 9, .16, .34, .04, .02, 'laiton', None, (0, .18, z)), 'rotation_euler', (PI / 2, 0, 0)) for z in (nz * dz / 2 + .12, -nz * dz / 2 - .12)]
    H_ = vide('heros'); hk = cle(H_, 'laiton', 1.25); ET_ = vide('etiquette', H_, (0, 0, -.15)); et = objet('et', decoupe([[(-.62, -1.15), (.62, -1.15), (.62, .55), (.32, .95), (-.32, .95), (-.62, .55)], rond(.09, 24, 0, .74)], .09, .02, 3, 50), 'laquev', ET_); et.rotation_euler.x = PI / 2; et2 = objet('et2', decoupe([[(-.66, -1.19), (.66, -1.19), (.66, .56), (.34, .99), (-.34, .99), (-.66, .56)], [(-.58, -1.11), (.58, -1.11), (.58, .54), (.30, .91), (-.30, .91), (-.58, .54)]], .12, .02, 3, 50), 'laiton', ET_); et2.rotation_euler.x = PI / 2; ET_.location = (.95, -.05, -.95)
    for y_, r_ in ((-.07, 0), (.07, PI)): a = texte('ESPACE', .30, .04, .006, 'jost-800-normal', 'ivoirel', ET_, (0, y_, -.25)); a.rotation_euler = (PI / 2, 0, r_); a = texte('THÈME', .17, .03, .004, 'jost-600-normal', 'ivoirel', ET_, (0, y_, .22)); a.rotation_euler = (PI / 2, 0, r_)
    fc = fil([(0, 0, 0)] * 12, .012, 'laiton', H_); hx, hz = K[19][1], K[19][2] + .72; po, vp, gg = poussiere(120, .012, 'laiton', 3); Q = np.stack([gg.uniform(-7, 7, 120), gg.uniform(-5, -.3, 120), gg.uniform(-4, 4, 120)], 1)
    d_ = fmt(1., 1.35); F = chemin([(0, (-7.2, -1.9, 2.0, -3.6, .1, 1.2, .12)), (1.6, (-3.4, -2.4 * d_, .9, -.6, .1, .3, -.06)), (3.4, (.6, -3.9 * d_, .1, 1.2, .1, .1, .05)), (4.6, (hx + .2, -7.4 * d_, .1, hx + .2, 0, .05, 0)), (6, (hx + .7, -6.9 * d_, -.05, hx + .35, 0, 0, -.03))])
    def anim(t):
        x = t / T; q = F(x); L(.3 + .5 * t); vp(Q + np.array((.3, 0, .05)) * t)
        for i, (k, kx, kz) in enumerate(K): d = x - (.2 + 2.9 * (kx + 6) / 12); k.rotation_euler.y = .32 * math.exp(-1.0 * max(0, d)) * math.sin(5.5 * max(0, d) * T * 2.2) * (d > 0) + .03 * math.sin(2 * t + i); k.rotation_euler.z = PI / 2 * .35 * math.sin(i * 7); 
        [setattr(o, 'hide_render', x > 3.5) for o in K[19][0].children]; k = k01(x, 3.5, 5.0); e = sort(k, 2.4); H_.location = (mel(hx, hx + .05, e), mel(-.02, -2.0, e), mel(hz, 1.15, e) + .35 * math.sin(PI * k)); H_.rotation_euler = (0, .10 * math.sin(3 * t) * k, -TAU * 1.5 * (1 - e) + TAU * 1.5 * (k == 0) + .25 * math.sin(2.2 * (x - 5.0) * T)); [setattr(o, 'hide_render', x <= 3.5) for o in (*hk.children, *ET_.children)]; fc.hide_render = True
        ET_.rotation_euler.y = .18 * math.sin(4.5 * t) * (1 - .6 * e); C(q[:3], q[3:6], q[6], foc=fmt(38, 38), net=(q[3], 0, q[5]) if x < 3.5 else tuple(H_.location), f=fmt(2.8, 3.2), dec=(0, fmt(0, .04)))
    return anim
@plan(24, 31)
def couloir():
    """l'enfilade : trois portes l'une derrière l'autre, chacune joue un style de vidéo et s'ouvre en deux sur la suivante ; au bout, la cuisine"""
    L = jour(.60); C = camera(26, 0); W, BA = 3.3, 7.0; DO = [('DESSIN ANIMÉ', 0, 1.9), ('QUIZ', 1, 3.6), ('DOSSIER', 2, 5.3), ('CUISINE', None, 6.35)]; YD = [6.0 + BA * k for k in range(4)]; A_, B_ = dalle(1.62, 1.72, .1, .02, .01, 'creme', None, (0, 0, -9)), dalle(1.62, 1.72, .1, .02, .01, 'emeraude_m', None, (0, 0, -9)); VA, VT, HB = [], [], 4.7; LB = HB * 9 / 16
    [objet('d', (A_ if (i + j) % 2 else B_).data, None, None, (j * 1.65 - .825, -1.7 + i * 1.75, -.05)) for i in range(20) for j in range(-2, 4)]
    mur = decoupe([[(-W, 0), (W, 0), (W, 7.6), (-W, 7.6)], [(-LB / 2, .02), (LB / 2, .02), (LB / 2, HB), (-LB / 2, HB)]], .5, .01); cad = decoupe([[(-LB / 2 - .22, 0), (LB / 2 + .22, 0), (LB / 2 + .22, HB + .22), (-LB / 2 - .22, HB + .22)], [(-LB / 2, -.1), (LB / 2, -.1), (LB / 2, HB), (-LB / 2, HB)]], .74, .03, 3, 50); co = decoupe([[(-LB / 2 - .45, 0), (LB / 2 + .45, 0), (LB / 2 + .30, .16), (-LB / 2 - .30, .16)]], .9, .03)
    pn = decoupe([[(-1.35, .55), (1.35, .55), (1.35, 5.2), (-1.35, 5.2)], [(-1.24, .66), (1.24, .66), (1.24, 5.09), (-1.24, 5.09)]], .12, .02); cot = dalle(32, 7.6, .3, .02, .01, 'lcreme', None, (-W, 13, 3.8)); cot.rotation_euler = (PI / 2, 0, PI / 2); c2 = objet('cote', cot.data, None, None, (W, 13, 3.8)); c2.rotation_euler = (PI / 2, 0, PI / 2)
    for s_ in (-1, 1):
        for h, z, m in ((.36, .18, 'emeraude_m'), (.10, .40, 'laiton'), (.16, 5.6, 'laiton')): o = dalle(32, h, .5, .02, .01, m, None, (s_ * W, 13, z)); o.rotation_euler = (PI / 2, 0, PI / 2)
        for i in range(8): y = -.2 + 3.5 * i; o = objet('pn', pn, 'laiton', None, (s_ * (W - .16), y, 0)); o.rotation_euler = (PI / 2, 0, -s_ * PI / 2); tour(arrondi([(0, 0), (.15, .0), (.27, .46), (0, .50)], .02), 32, 'ampoule2', None, (s_ * (W - .45), y, 2.9)); tour(arrondi([(0, -.30), (.05, -.24), (.10, 0), (0, .02)], .01), 24, 'laiton', None, (s_ * (W - .45), y, 2.9))
    for i in range(9): y = -1 + 3.5 * i; fil([((W - .1) * math.cos(q), 0, 5.6 + 1.9 * math.sin(q)) for q in np.linspace(0, PI, 40)], .08, 'laiton', None, (0, y, 0)); tour([(.30 * math.sin(q), -.30 * math.cos(q)) for q in np.linspace(0, PI, 20)], 40, 'ampoule2', None, (0, y + .4, 6.3), angle=80)
    for k, (mot, c, x0) in enumerate(DO):
        y = YD[k]; o = objet('mur', mur if c is not None else mur.copy(), 'laquev' if c is not None else 'lcreme', None, (0, y, 0)); o.rotation_euler.x = PI / 2; o = objet('cad', cad, 'laiton', None, (0, y, 0)); o.rotation_euler.x = PI / 2; o = objet('fr', co, 'laiton', None, (0, y, HB + .26)); o.rotation_euler.x = PI / 2; tx = texte(mot, fmt(.62, .56) if len(mot) < 9 else fmt(.52, .44), .10, .012, POL, 'laiton', None, (0, y - .33, HB + .86)); tx.rotation_euler.x = PI / 2
        if c is not None: m, va = film(f'st{k}', *((VRAIES[c][0], 1.12, VRAIES[c][1], VRAIES[c][2]))); VA.append(va)
        for s_ in (-1, 1):
            g_ = vide('gond', None, (s_ * LB / 2, y + .05, 0)); pl = dalle(LB / 2 - .03, HB - .05, .12, .02, .01, 'laiton', g_, (-s_ * LB / 4, 0, HB / 2)); pl.rotation_euler.x = PI / 2
            if c is not None: e = ecran(LB / 2 - .07, HB - .10, .01, m, g_, (-s_ * LB / 4, -.075, HB / 2)); e.rotation_euler.x = PI / 2; u = e.data.uv_layers[0].data; [setattr(q, 'uv', (q.uv[0] * .5 + (.5 if s_ > 0 else 0), q.uv[1])) for q in u]
            else: hu = objet('hub', decoupe([rond(.42, 48)], .16, .02), 'ampoule2', g_, (-s_ * LB / 4, 0, 3.0)); hu.rotation_euler.x = PI / 2; an = anneau(.42, .52, -.10, .10, 'argent', g_, (-s_ * LB / 4, 0, 3.0), b=.02, n=64); an.rotation_euler.x = PI / 2; pq = dalle(LB / 2 - .3, .7, .16, .03, .01, 'argentsatin', g_, (-s_ * LB / 4, 0, .5)); pq.rotation_euler.x = PI / 2
            VT.append((g_, s_, x0))
    bl = dalle(12, 12, .1, .02, .01, 'ampoule2', None, (0, 33.5, 3)); bl.rotation_euler.x = PI / 2; brume(12, 40, (.95, .70, .42), k=.45); F = chemin([(0, (-2.2,)), (1.9, (YD[0] - 4.1,)), (2.7, (YD[0] + .4,)), (3.6, (YD[1] - 4.0,)), (4.4, (YD[1] + .4,)), (5.3, (YD[2] - 4.0,)), (6.05, (YD[2] + .6,)), (7, (YD[3] - .2,))])
    def anim(t):
        x = t / T; [va(t + .5 * i) for i, va in enumerate(VA)]; y = float(F(x)[0]); L(.2 + .1 * t); C((.40 * math.sin(1.9 * x), y, 2.15 + .22 * math.sin(2.3 * x)), (.25 * math.sin(1.9 * x + 1), y + 6, fmt(3.05, 3.0)), .07 * math.sin(1.7 * x + .4), foc=fmt(25, 26) + 6 * math.sin(PI * k01(x, 0, 7)))
        for g_, s_, x0 in VT: k = (x - x0) * T; g_.rotation_euler.z = -s_ * 1.85 * sort(k / .42, 2.2) if k > 0 else 0
    return anim
def convive(x, parent=None, r=1.75):
    """une assiette d'argent sous sa cloche ; rend la cloche et l'assiette"""
    A = vide('assiette', parent, (x, 0, 0)); tour(arrondi([(0, .06), (r * .85, .06), (r * 1.22, .17), (r * 1.25, .13), (r * .9, 0), (0, 0)], .03), 200, 'argent', A); K = vide('cloche', A, (0, 0, .15)); a = np.linspace(0, PI / 2, 44); tour([(r * 1.04, 0), (r * 1.06, .05), (r * 1.0, .09)] + [(r * math.cos(q) ** .88, .10 + r * .92 * math.sin(q)) for q in a], 220, 'argent', K, angle=60); anneau(r * 1.0, r * 1.075, -.01, .06, 'laiton', K, b=.02, n=200); tour(arrondi([(0, 0), (.10, 0), (.07, .16), (.20, .28), (.22, .40), (.0, .50)], .05, 5), 64, 'laiton', K, (0, 0, r * .92 + .06)); return A, K
def souleve(K, k, s=1):
    """la cloche s'envole en basculant"""
    e = entre(k01(k, 0, .55), 1.6) if k < .55 else 1 + (k - .55) * 3.2; K.location = (s * 1.9 * e, .9 * e, .15 + 4.2 * e); K.rotation_euler = (-.35 * e, s * .95 * min(1.3, e), 0)
    for o in K.children: o.hide_render = k > 1.3
MX = (0., 7.5, 15., 22.5)
@plan(31, 45)
def cuisine():
    """quatre cloches d'argent se soulèvent l'une après l'autre : le texte, la voix, les images, le montage"""
    L = jour(.80); C = camera(46, 3.0); soleil((-5, -7, 8), (0, 0, 0), 1.8); colonnade(-14, 36.4, 11.5); so = dalle(80, 40, .1, .02, .01, 'creme', None, (11, 20, -2.6)); ta = dalle(60, 9, .4, .1, .05, 'emeraude_m', None, (11, 1.2, -.2)); [dalle(60, .10, .42, .02, .01, 'laiton', None, (11, y, -.195)) for y in (-3.1, -2.8)]; G = [convive(x) for x in MX]
    # le texte : des pages qui jaillissent en éventail
    PA = []; pg = decoupe([[(-.55, -.78), (.55, -.78), (.55, .78), (-.55, .78)]], .012, .003); li = [decoupe([[(-.42, y - .018), (x1, y - .018), (x1, y + .018), (-.42, y + .018)]], .006, .001) for y, x1 in zip(np.linspace(.30, -.62, 8), (.42, .36, .42, .28, .42, .40, .33, .12))]; tt = texte('Il était une fois', .135, .008, .001, 'playfair-display-800-italic', 'encre', None, (0, 0, -9)); tt.hide_render = True
    for i in range(11): e = vide('page', G[0][0]); f = vide('f', e); [setattr(objet('p', pg, 'papier', f), 'rotation_euler', (PI / 2, 0, 0))]; [setattr(objet('l', q, 'encre', f, (0, -.010, 0)), 'rotation_euler', (PI / 2, 0, 0)) for q in li]; z = objet('t', tt.data, None, f, (0, -.012, .52)); z.rotation_euler.x = PI / 2; PA.append((e, f))
    # la voix : un micro d'or et sa couronne de sons
    MI = vide('micro', G[1][0]); tour(arrondi([(0, 0), (.62, 0), (.62, .07), (.10, .16), (.0, .16)], .03), 80, 'laiton', MI); tour([(.055, .1), (.055, 1.25)], 24, 'laiton', MI); TE = vide('tete', MI, (0, 0, 1.85)); TE.rotation_euler = (.22, 0, 0); a = np.linspace(-PI / 2, PI / 2, 40); tour([(.40 * math.cos(q), .50 * math.sin(q) + (.22 if q > 0 else -.22)) for q in a], 100, 'noir', TE, angle=70); [tour([((.415 * math.sqrt(max(0, 1 - (max(0, abs(z) - .22) / .50) ** 2))) + .012 * math.cos(w), z + .012 * math.sin(w)) for w in np.linspace(0, TAU, 8, endpoint=False)], 80, 'laiton', TE, ferme=True) for z in np.linspace(-.64, .64, 15)]; anneau(.41, .47, -.07, .07, 'laiton', TE, b=.02, n=80)
    for i in range(16): a_ = TAU * i / 16; fil([(.42 * math.cos(q) * math.cos(a_), .42 * math.cos(q) * math.sin(a_), .505 * math.sin(q) + (.22 if q > 0 else -.22)) for q in np.linspace(-1.5, 1.5, 24)], .011, 'laiton', TE)
    BR = []; bm_ = tour(arrondi([(0, 0), (.055, 0), (.055, 1), (0, 1)], .02), 20, 'laiton', None, (0, 0, -9)); bm_.hide_render = True
    for i in range(44): a_ = TAU * i / 44; BR.append((objet('b', bm_.data, 'laiton' if i % 2 else 'emeraude', G[1][0], (1.36 * math.cos(a_), 1.36 * math.sin(a_), .15)), i))
    # les images : un bouquet de vidéos encadrées
    IM, VA, MM = [], [], []
    for i in range(9): c = VRAIES[i]; m, va = film(f'im{i}', c[0], 1.1, c[1], c[2]); MM.append(m); e = vide('im', G[2][0]); q = ecran(.72, 1.28, .05, m, e, (0, -.035, 0)); q.rotation_euler.x = PI / 2; b = dalle(.80, 1.36, .05, .08, .015, 'laiton', e); b.rotation_euler.x = PI / 2; a_ = (i - 4) * .36; IM.append((e, (1.85 * math.sin(a_) * (1. if i % 2 else .62), -.25 + .35 * (i % 2), 1.02 + (.95 if i % 2 == 0 else .05) + .45 * math.cos(a_)), a_, i)); VA.append(va)
    # le montage : une pellicule qui s'enroule autour d'une bobine
    BO = vide('bobine', G[3][0], (0, 0, 1.55)); [setattr(roue(.95, 6, .06, 5, .2, .10, .10, 'laiton', BO, (0, y, 0), False), 'rotation_euler', (PI / 2, 0, 0)) for y in ()]
    fl = decoupe([rond(.92, 96)] + [rond(.24, 32, .52 * math.cos(q), .52 * math.sin(q)) for q in np.arange(5) * TAU / 5] + [rond(.09, 24)], .06, .015, 3, 50); [setattr(objet('fl', fl, 'laiton', BO, (0, y, 0)), 'rotation_euler', (PI / 2, 0, 0)) for y in (-.24, .24)]; n_ = tour([(.30, -.22), (.30, .22)], 48, 'noir', BO); n_.rotation_euler.x = PI / 2; FI = []
    for i in range(22): c = i % 3; e = vide('vue', G[3][0]); b = dalle(.40, .74, .02, .03, .004, 'noir', e); b.rotation_euler.x = PI / 2; m = MM[(i * 4) % 9]; q = ecran(.33, .587, .02, m, e, (0, -.014, 0)); q.rotation_euler.x = PI / 2; q2 = ecran(.33, .587, .02, m, e, (0, .014, 0)); q2.rotation_euler = (PI / 2, 0, PI); FI.append((e, i))
    po, vp, gg = poussiere(160, .014, 'laiton', 9); Q = gg.normal(0, 1, (160, 3)); Q /= np.linalg.norm(Q, axis=1)[:, None]; Q[:, 2] = np.abs(Q[:, 2]); rr = gg.uniform(1., 3.6, 160)[:, None]; D0 = 3.5; dv = fmt(1., 1.42)
    def anim(t):
        x = t / T; i = min(3, int(x // D0)); u = x - D0 * i; L(.2 + .15 * t)
        for k, (A, K) in enumerate(G): souleve(K, (x - D0 * k - .55) * T, 1 if k % 2 else -1) if x > D0 * k + .55 else (setattr(K, 'location', (0, 0, .15 + .012 * math.sin(60 * t) * (x > D0 * k + .2))), setattr(K, 'rotation_euler', (0, 0, 0)))
        s = lambda k, d=0.: rebond(max(0, (x - D0 * k - .75 - d) * T) / .75)
        for j, (e, f) in enumerate(PA): q = max(.001, s(0, .05 * j)); a = (j - 5) * .235; e.location = (0, .03 * j - .1, .55); e.rotation_euler = (0, a * q, 0); f.location = (0, 0, 1.05 * q + .10 * math.sin(3 * t + j)); f.scale = (min(1, q),) * 3; f.rotation_euler.z = .35 * math.sin(2.2 * t + .5 * j)
        q = s(1); MI.location.z = .14 - 2.6 * (1 - q); MI.rotation_euler.z = 5.5 * (1 - q) + .6 * math.sin(1.6 * t)
        for o, j in BR: v = abs(math.sin(j * .9 + 11 * t) * math.sin(j * .37 - 7 * t) + .3 * math.sin(j * 2.1 + 17 * t)); o.scale.z = max(.02, s(1, .1) * (.12 + 1.15 * v))
        [va(t) for va in VA]
        for e, P, a, j in IM: q = max(.001, s(2, .07 * ((j * 4) % 9))); e.location = (P[0] * q, P[1], .3 + (P[2] - .3 + .05 * math.sin(2.5 * t + j)) * q); e.scale = (min(1.08, q),) * 3; e.rotation_euler = (0, a * .32 * q, .16 * math.sin(1.8 * t + j) - 3. * (1 - min(1, q)))
        q = s(3); BO.location.z = .3 + 1.35 * q; BO.scale = (max(.001, min(1.1, q)),) * 3; BO.rotation_euler = (0, 4.5 * t, .35 * math.sin(1.3 * t))
        for e, j in FI: q = max(.001, s(3, .045 * j)); a = .44 * j - 2.6 * t; rh = 1.10 + .042 * j; e.location = (rh * math.cos(a) * q, rh * math.sin(a) * q, .45 + .118 * j * q); e.rotation_euler = (0, 0, a + PI / 2); e.scale = (min(1, q),) * 3
        k = max(0, (x - D0 * i - .6) * T); vp(np.array((MX[i], 0, .9)) + Q * rr * (1 - math.exp(-4 * k)) + np.array((0, 0, -.7)) * k * k, (1 - entre(k / 1.4, 2)) if x > D0 * i + .6 else .001)
        e = doux(k01(u, 0, .75)) if i else 1.; xx = mel(MX[i - 1], MX[i], e) if i else MX[0]; v = u / D0; or_ = (-1) ** i; ax_ = or_ * mel(.42, -.20, sort(v, 1.6)); R = (mel(6.3, 5.2, sort(k01(u, .3, 3.5), 1.6)) + 1.4 * math.sin(PI * k01(u, 0, .75)) * (i > 0) + (0, 0, 1.5, 1.0)[i]) * dv; zz = mel(1.6, 2.3, sort(v)); C((xx + R * math.sin(ax_), -R * math.cos(ax_), zz), (xx, 0, mel(1.05, 1.62, sort(k01(u, .4, 1.6)))), .05 * or_ * math.cos(2.2 * v), net=(xx, -.4, 1.4), f=3.0, foc=fmt(40, 40), dec=fmt((-.15 * or_ * 0 - .14, 0), (0, .05)))
    return anim
from montre import telephone
@plan(45, 50.5)
def servie():
    """la grande cloche se lève : la vidéo est servie, sur un plateau d'argent"""
    L = jour(.85); C = camera(40, 2.8); soleil((-5, -7, 8), (0, 0, 0), 2.0); colonnade(-12.6, 12.6, 10, 4.2); so = dalle(80, 40, .1, .02, .01, 'creme', None, (0, 20, -2.6)); ta = objet('table', decoupe([rond(5.2, 200)], .4, .08, 4), 'emeraude_m', None, (0, 0, -.21)); anneau(5.14, 5.26, -.30, -.12, 'laiton', None, b=.03, n=220); A, K = convive(0, None, 2.35); X = vide('x', A); PH = []
    for i, (k, x, h) in enumerate(((0, 0, 3.0), (1, -1.55, 2.0), (3, 1.55, 2.0))): e, va = telephone(VRAIES[k], h, 1.12, X, f'p{i}'); PH.append((e, va, x, h, i))
    PC = [convive(5.0 * math.cos(a) * .72, None, .62) for a in ()]; po, vp, gg = poussiere(420, .017, 'laiton', 9); Q = gg.normal(0, 1, (420, 3)); Q /= np.linalg.norm(Q, axis=1)[:, None]; Q[:, 2] = np.abs(Q[:, 2]) * 1.2; rr = gg.uniform(1.2, 6.5, 420)[:, None]
    def anim(t):
        x = t / T; L(.3 + .4 * t); k = (x - .75) * T; (souleve(K, k * .85) if k > 0 else (setattr(K, 'location', (0, 0, .15 + .02 * math.sin(64 * t)))))
        for e, va, xx, h, i in PH: q = rebond(max(0, k - .10 - .13 * i) / .75); va(t); e.location = (xx * min(1.05, q), .55 * (i > 0), .32 + h / 2 * 1.02 - (h + .8) * (1 - q) + .05 * math.sin(2.4 * t + i)); e.rotation_euler = (0, 0, (-.42 * np.sign(xx)) + .22 * math.sin(1.9 * t + i) + (2.6 if i == 0 else 1.2) * (1 - min(1, q))); [setattr(o, 'hide_render', k < 0) for o in e.children]
        m = 1 - math.exp(-3.2 * max(0, k)); vp(np.array((0, 0, .8)) + Q * rr * m + np.array((0, 0, -.8)) * max(0, k) ** 2, 1 - .8 * entre(k / 2.2, 2) if k > 0 else .001); v = x / 5.5; a = mel(-.55, .28, sort(v, 1.4)); R = mel(8.6, fmt(6.6, 9.6), sort(v, 1.8)) * fmt(1, 1); C((R * math.sin(a), -R * math.cos(a), mel(1.1, 2.1, sort(v))), (0, 0, mel(1.25, fmt(1.72, 2.0), sort(k01(x, .5, 2.4)))), mel(-.09, .02, sort(v)), net=(0, -.1, 1.7), f=3.2, foc=fmt(38, 38), dec=fmt((-.17, 0), (0, .04)))
    return anim
@plan(50.5, 56)
def note():
    """l'addition : le tampon tombe, « payée une seule fois »"""
    L = jour(.80); C = camera(46, 3.4); soleil((-6, -4, 9), (0, 0, 0), 2.2); ta = dalle(30, 30, .4, .1, .05, 'emeraude_m', None, (0, 0, -.22)); P = vide('plateau', None, (0, 0, 0)); ov = lambda k: [(3.0 * k * math.cos(a), 2.15 * k * math.sin(a)) for a in np.linspace(0, TAU, 160, endpoint=False)]; objet('fond', decoupe([ov(1.)], .08, .02), 'argent', P, (0, 0, .04)); objet('bord', decoupe([ov(1.05), ov(.95)], .20, .06, 5, 60), 'argent', P, (0, 0, .10)); [setattr(anneau(.30, .40, -.05, .05, 'laiton', P, (sx * 3.15, 0, .16), b=.04, n=60), 'scale', (1, 1.5, 1)) for sx in (-1, 1)]
    F_ = vide('note', P, (0, 0, .10)); pg = objet('p', decoupe([[(-1.25, -1.72), (1.25, -1.72), (1.25, 1.72), (-1.25, 1.72)]], .03, .008), 'papier', F_); w = lambda s_, y, t_, pol='jost-600-normal', m='encre', x=0, al_='CENTER': texte(s_, t_, .012, .002, pol, m, F_, (x, y, .022), al_); w('LA NOTE', 1.28, .36, POL); [setattr(objet('l', decoupe([[(-1.0, y - .008), (1.0, y - .008), (1.0, y + .008), (-1.0, y + .008)]], .010, .001), 'encre', F_), 'location', (0, 0, .02)) for y in (1.02, .06, -.02)]; w('Clap', .74, .30, 'playfair-display-800-italic', x=-1.0, al_='LEFT'); w('1', .74, .26, 'playfair-display-800-normal', x=1.0, al_='RIGHT'); w('le logiciel qui fait tes vidéos', .36, .128, x=-1.0, al_='LEFT')
    E = vide('encre', F_, (.05, -.80, .024)); E.rotation_euler.z = .16; objet('c1', decoupe([[(-1.08, -.46), (1.08, -.46), (1.08, .46), (-1.08, .46)], [(-1.02, -.40), (1.02, -.40), (1.02, .40), (-1.02, .40)]], .012, .003), 'emeraude', E); texte('PAYÉE', .40, .012, .003, 'jost-800-normal', 'emeraude', E, (0, .13, 0)); texte('UNE SEULE FOIS', .215, .012, .003, 'jost-800-normal', 'emeraude', E, (0, -.22, 0))
    TA = vide('tampon', F_); objet('sem', decoupe([[(-1.12, -.50), (1.12, -.50), (1.12, .50), (-1.12, .50)]], .16, .03, 3), 'laquev', TA, (0, 0, .09)); objet('sem2', decoupe([[(-1.16, -.54), (1.16, -.54), (1.16, .54), (-1.16, .54)]], .10, .03, 3), 'laiton', TA, (0, 0, .21)); tour(arrondi([(0, .25), (.34, .25), (.30, .38), (.12, .52), (.10, .95), (.24, 1.20), (.30, 1.45), (.18, 1.68), (0, 1.74)], .06, 6), 80, 'laiton', TA, angle=60)
    st = vide('stylo', P, (2.15, -.2, .20)); s_ = tour(arrondi([(0, 0), (.02, .02), (.07, .35), (.085, .40), (.085, 1.5), (.07, 2.3), (0, 2.34)], .02), 32, 'laquev', st); s_.rotation_euler = (PI / 2, 0, 0); s_.location.y = 1.1; [setattr(anneau(.075, .10, z - .03, z + .03, 'laiton', s_, b=.01, n=32), 'location', (0, 0, 0)) for z in (.42, 1.5)]
    po, vp, gg = poussiere(90, .013, 'laiton', 2); an = gg.uniform(0, TAU, 90); vr = gg.uniform(.6, 3.2, 90); vz = gg.uniform(.3, 1.8, 90)
    def anim(t):
        x = t / T; L(.5 + .35 * t); k = (x - 3.0) * T; a = k01(x, 1.9, 3.0); b_ = sort((x - 3.35) / 1.3, 2); im = k >= 0; TA.location = (.05 + 2.6 * b_, -.80 - .6 * b_, mel(4.6, .03, a ** 2.6) + 3.4 * b_); TA.rotation_euler = (.0, .45 * b_, .16 + .5 * (1 - sort(a, 2)) + .4 * b_); [setattr(o, 'hide_render', x < 1.9 or b_ > .97) for o in TA.children]; [setattr(o, 'hide_render', not im) for o in E.children]
        c = math.exp(-9 * k) * math.sin(46 * k) if im else 0; P.location = (0, 0, .06 * c); P.rotation_euler = (.02 * c, 0, -1.1 * (1 - sort((x + .3) / 1.7, 3)) + .05 * math.sin(1.3 * t)); P.location.x = -7 * (1 - sort((x + .4) / 1.4, 3)); m = 1 - math.exp(-4 * max(0, k)); vp(np.stack([.05 + (1.1 + vr * m) * np.cos(an), -.8 + (.5 + vr * m) * np.sin(an), .12 + vz * m - .9 * max(0, k) ** 2], 1), 1 if im else .001)
        v = x / 5.5; C((mel(-2.8, .5, sort(v, 1.5)), mel(-5.4, -3.9, sort(v, 1.5)) * fmt(1, 1.1), mel(3.4, fmt(5.2, 6.6), sort(v, 1.5)) + .06 * c), (0, mel(.1, -.22, sort(v)), .1), mel(.16, .0, sort(v)) + .012 * c, foc=fmt(43, 40), f=3.4, net=(0, -.6, .1), dec=fmt((-.17, 0), (0, .06)))
    return anim
@plan(56, 60)
def repos():
    """et toi, tu te reposes : la piscine du palace, le soir ; la pancarte « ne pas déranger » se balance"""
    L = jour(partout=.80, couleurs=((1., .42, .12), (1., .40, .20), (.55, .28, .36), (.13, .20, .42), (.02, .08, .26))); C = camera(30, 0); soleil((-9, -16, 9), (0, 0, 0), 2.6, .05, (1., .70, .42)); m, t, n, o, b = noeuds('eau'); b.inputs['Base Color'].default_value = (.0, .22, .22, 1); b.inputs['Roughness'].default_value = .015; b.inputs['Specular IOR Level'].default_value = .8; z = n('ShaderNodeTexNoise'); z.noise_dimensions = '4D'; z.inputs['Scale'].default_value = 1.1; z.inputs['Detail'].default_value = 3; tc = n('ShaderNodeTexCoord'); t.links.new(tc.outputs['Object'], z.inputs['Vector']); bu = n('ShaderNodeBump'); bu.inputs['Strength'].default_value = .16; bu.inputs['Distance'].default_value = .25; t.links.new(z.outputs[0], bu.inputs['Height']); t.links.new(bu.outputs[0], b.inputs['Normal']); MAT['mer'] = m.copy(); b.inputs['Emission Color'].default_value = (.0, .62, .60, 1); b.inputs['Emission Strength'].default_value = .30; eau = dalle(34, 60, .1, .02, .01, 'eau', None, (0, 20, -.30))
    mer = dalle(900, 700, .1, .02, .01, 'mer', None, (0, 420, -3.)); [dalle(l, w, .5, .04, .03, 'creme', None, (x, y, -.12)) for l, w, x, y in ((60, 9, 0, -3.6), (13, 60, 23.5, 20), (13, 60, -23.5, 20))]; [dalle(l, w, .06, .02, .01, 'laiton', None, (x, y, .14)) for l, w, x, y in ((34, .10, 0, .72), )]
    def transat(x, y, a):
        G = vide('transat', None, (x, y, .13)); G.rotation_euler.z = a; [fil([(sx * .46, -1.15, .34), (sx * .46, .55, .34), (sx * .46, 1.35, .98)], .035, 'laiton', G) for sx in (-1, 1)]; [fil([(sx * .46, yy, .34), (sx * .46, yy, .0)], .03, 'laiton', G) for sx in (-1, 1) for yy in (-.95, .45)]; q = dalle(.86, 1.62, .15, .07, .05, 'lcreme', G, (0, -.32, .43)); d = dalle(.86, 1.02, .15, .07, .05, 'lcreme', G, (0, .93, .80)); d.rotation_euler.x = .68; c = dalle(.60, .30, .16, .10, .06, 'laquev', G, (0, 1.17, 1.10)); c.rotation_euler.x = .68; return G
    transat(-1.25, -1.35, .16 + PI); transat(1.35, -1.35, -.12 + PI); pa = vide('parasol', None, (.05, -2.0, .13)); tour([(.045, 0), (.045, 3.1)], 20, 'laiton', pa); k = 16; me = D.meshes.new('toile'); vs = [(0, 0, 3.25)]; F_ = []
    for i in range(k * 4): a = TAU * i / (k * 4); vs += [(1.05 * math.cos(a), 1.05 * math.sin(a), 3.02), (1.95 * math.cos(a), 1.95 * math.sin(a), 2.60 - .05 * abs(math.sin(a * k / 2)))]
    N_ = k * 4; F_ = [(0, 1 + 2 * i, 1 + 2 * ((i + 1) % N_)) for i in range(N_)] + [(1 + 2 * i, 2 + 2 * i, 2 + 2 * ((i + 1) % N_), 1 + 2 * ((i + 1) % N_)) for i in range(N_)]; me.from_pydata(vs, [], F_); me.materials.append(MAT['laquev']); me.materials.append(MAT['lcreme']); [setattr(p_, 'material_index', (i % N_) // 4 % 2) for i, p_ in enumerate(me.polygons)]; o_ = objet('toile', me, None, pa); tour([(.045 + .0, 3.2), (.09, 3.3), (0, 3.42)], 20, 'laiton', pa)
    tb = vide('gueridon', None, (.05, -1.0, .13)); tour(arrondi([(0, .50), (.36, .50), (.36, .56), (0, .56)], .015), 60, 'laiton', tb); tour([(.03, 0), (.03, .5)], 16, 'laiton', tb); mini, dm, _ = sonnette(tb, e=.13, mot=None); mini.location = (0, 0, .56)
    PN = vide('pancarte', None, (0, 0, 0)); co = [(-.62, -.98), (.62, -.98), (.62, 1.0), (.30, 1.32), (-.30, 1.32), (-.62, 1.0)]; objet('pn', decoupe([co, rond(.20, 40, 0, .95)], .06, .015, 3, 50), 'laquev', PN).rotation_euler.x = PI / 2; objet('pb', decoupe([[(x * 1.06, y * 1.045) for x, y in co], [(x * .95, y * .965) for x, y in co]], .09, .015, 3, 50), 'laiton', PN).rotation_euler.x = PI / 2
    for y_, mot, ta_ in ((.38, 'NE PAS', .22), (.10, 'DÉRANGER', .185), (-.42, 'Clap travaille', .155)): a = texte(mot, ta_, .03, .004, 'jost-800-normal' if y_ > 0 else 'limelight-400-normal', 'ivoirel', PN, (0, -.045, y_)); a.rotation_euler.x = PI / 2
    PN.scale = (.50,) * 3
    def anim(t):
        x = t / T; z.inputs['W'].default_value = .55 * t; L(2.4); v = x / 4; y = mel(-9.0, -6.6, sort(v, 1.5)); zc = mel(.95, 1.75, sort(v, 1.5)); C((mel(1.4, .1, sort(v)), y, zc), (0, 6, mel(1.6, fmt(1.45, 1.9), sort(v))), .05 * (1 - sort(v)), foc=fmt(29, 30)); s = sort((x + .2) / .9, 3); PN.location = (fmt(1.05, .34), y + 2.55, zc + fmt(.06, -.06) + 2.2 * (1 - s)); PN.rotation_euler = (0, .34 * math.exp(-1.1 * t) * math.sin(7.5 * t + .6), -.16 + .10 * math.sin(3 * t))
    return anim
@plan(60, 70)
def facade():
    """la façade, au crépuscule : chaque fenêtre joue une vidéo ; l'enseigne CLAP s'allume lettre après lettre"""
    m_, t, n, o, b = noeuds('nuit_f'); L = jour(partout=.62, couleurs=((1., .40, .13), (.70, .26, .22), (.16, .12, .22), (.025, .05, .13), (.004, .016, .05))); C = camera(34, 0); soleil((-9, -16, 5), (0, 0, 6), 1.5, .1, (1., .76, .48)); SW, NX, NZ, pas, et = 12.6, 7, 4, 1.72, 2.55
    mu = dalle(SW, 13.4, .8, .03, .03, 'lcreme', None, (0, .4, 6.7)); mu.rotation_euler.x = PI / 2; VI, MM = [], []; [MM.append(film(f'fa{i}', VRAIES[i][0], 1.25, VRAIES[i][1], VRAIES[i][2])) for i in range(9)]; cd = decoupe([[(-.62, -.98), (.62, -.98), (.62, .98), (-.62, .98)], [(-.50, -.88), (.50, -.88), (.50, .88), (-.50, .88)]], .20, .03, 3, 50); ap = decoupe([[(-.78, 0), (.78, 0), (.70, .12), (-.70, .12)]], .34, .02); lum = lumineux('eteint', (.02, .02, .025), 1.)
    for i in range(NX):
        for j in range(NZ - 1): x, z = (i - 3) * pas, 5.0 + et * j; q = ecran(1.0, 1.76, .02, MM[(i * 2 + j * 5) % 9][0], None, (x, -.02, z)); q.rotation_euler.x = PI / 2; [setattr(objet('c', k, 'laiton', None, (x, -.06, z + dz)), 'rotation_euler', (PI / 2, 0, 0)) for k, dz in ((cd, 0), (ap, -1.12), (ap, .98))]; VI.append((q, .3 + .13 * ((i * 5 + j * 3) % 11)))
    for i in range(NX + 1): x = (i - 3.5) * pas; p_ = dalle(.24, 8.0, .22, .03, .02, 'emeraude_m', None, (x, -.06, 7.4)); p_.rotation_euler.x = PI / 2; [tour(arrondi([(0, 0), (.20, 0), (.16, .14), (0, .14)], .02), 24, 'laiton', None, (x, -.08, z)) for z in (3.4, 11.3)]
    for z, h, d, m in ((3.15, .30, 1.3, 'creme'), (11.75, .55, 1.6, 'creme'), (12.1, .12, 1.8, 'laiton'), (3.33, .07, 1.4, 'laiton')): o = dalle(SW + .5, h, d, .03, .03, m, None, (0, .2, z)); o.rotation_euler.x = PI / 2
    [setattr(c := colonne(.26, 2.9, 'emeraude_m'), 'location', (x, -1.15, .1)) for x in (-5.4, -3.6, -1.5, 1.5, 3.6, 5.4)]; ma = dalle(4.1, .42, 3.2, .05, .03, 'laquev', None, (0, -1.2, 3.15)); ma.rotation_euler.x = PI / 2; [tour([(.045 * math.sin(q), -.045 * math.cos(q)) for q in np.linspace(0, PI, 8)], 10, 'ampoule', None, (-1.95 + .26 * i, -2.84, 3.15)) for i in range(16)]
    po_ = dalle(2.3, 2.7, .1, .02, .01, 'ampoule2', None, (0, -.02, 1.45)); po_.rotation_euler.x = PI / 2; [setattr(dalle(.07, 2.7, .14, .01, .01, 'laiton', None, (x, -.06, 1.45)), 'rotation_euler', (PI / 2, 0, 0)) for x in (-1.15, -.02, .02, 1.15)]; [dalle(6 + 1.1 * i, .5, .14, .02, .02, 'creme' if i % 2 else 'blanc_m', None, (0, -2.6 - .45 * i, .28 - .13 * i)) for i in range(4)]; [dalle(1.6, 1.6, .1, .02, .01, 'emeraude_m' if (i + j) % 2 else 'creme', None, (-11.2 + 1.63 * i, -5.1 - 1.63 * j, -.22)) for i in range(15) for j in range(7)]
    WL = larg_lettres('CLAP', POL, 3.7); esp = .34; xx = -(sum(WL) + 3 * esp) / 2; LE = []; zl = 14.35
    for c, l in zip('CLAP', WL):
        e = vide('l', None, (xx + l / 2, -.1, zl)); a = texte(c, 3.7, .46, .045, POL, 'laiton', e); a.rotation_euler.x = PI / 2; f = texte(c, 3.7, .02, .0, POL, 'ampoule2', e, (0, -.27, 0)); f.rotation_euler.x = PI / 2; f.scale = (.985, .985, 1); LE.append((e, f, xx + l / 2)); xx += l + esp
    [fil([(x, .3, 12.1), (x, .3, 13.0)], .06, 'laiton') for x in np.linspace(-3.6, 3.6, 7)]; po, vp, gg = poussiere(260, .035, 'ampoule', 4); P = np.stack([gg.uniform(-11, 11, 260), gg.uniform(-9, -1, 260), gg.uniform(-2, 16, 260)], 1); cx = fmt(4.6, 0)
    F = chemin([(0, (0, -5.4, 1.5, 0, 0, 3.4, 24, .06)), (1.8, (-1.6, -9.5, 4.5, 0, 0, 8.0, 26, -.06)), (3.6, (-1.0, fmt(-20, -25), 8.0, 0, 0, fmt(9.0, 8.8), fmt(32, 33), 0)), (10, (0, fmt(-24, -29), 8.2, 0, 0, fmt(9.0, 8.4), fmt(32, 33), 0))])
    def anim(t):
        x = t / T; [va(t + .37 * i) for i, (_, va) in enumerate(MM)]; L(1.2); [setattr(q, 'hide_render', x < x0) for q, x0 in VI]
        for i, (e, f, lx) in enumerate(LE): k = max(0, x - 2.6 - .5 * i) * T; f.hide_render = k <= 0 or (.07 < k < .13) or (.20 < k < .23); s = 1 + .16 * math.exp(-7 * k) * (k > 0); e.scale = (s, s, s)
        vp(P + np.array((.1 * math.sin(t), 0, .42 * t)), .8); q = F(x); d = doux(k01(x, 2.2, 4.2)); C(q[:3], q[3:6], q[7], foc=q[6], dec=fmt((-.225 * d, 0), (0, -.02 * d)))
    return anim
if __name__ == '__main__':
    nom, dos, im = sys.argv[1:4]; a, b, fn = PLANS[nom]; neuf(); bijoux(); palace(); reglage(int(sys.argv[4]) if len(sys.argv) > 4 else 8, int(sys.argv[5]) if len(sys.argv) > 5 else 100, flou=not os.environ.get('NET')); t = time.time(); anim = fn(); print('décor', round(time.time() - t, 1), 's', flush=True)
    calcule(anim, range(*map(int, im.split('-'))) if '-' in im else [int(x) for x in im.split(',')], dos, a * T)
