"""Film 7, « L'enquête » : une chaîne sans vie sur le bitume mouillé, trois suspects alignés, un portable détective, et une porte de prison qui s'ouvre."""
from objets import *
from personnages import troue, la_panne, la_flemme
import enquete_plans as EP
def cadrer(c, n, t): p, v, f, net, o = EP.CAM[n](t); viser(c, p, v, f, net, o)
def ruban(P, l, m, y=0.0):
    """une bande de pellicule qui suit ces points (x, z) ; sa largeur est dans la profondeur"""
    V, F, U = [], [], []; d = 0
    for i, (x, z) in enumerate(P):
        if i: d += math.hypot(x - P[i - 1][0], z - P[i - 1][1])
        V += [(x, y - l / 2, z), (x, y + l / 2, z)]; U.append(d)
    F = [(2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2) for i in range(len(P) - 1)]; me = bpy.data.meshes.new('rub'); me.from_pydata(V, [], F); uv = me.uv_layers.new(name='uv')
    for f in me.polygons:
        f.use_smooth = True
        for li, vi in zip(f.loop_indices, f.vertices): uv.data[li].uv = (U[vi // 2] / (l * 2.4), vi % 2)
    return objet('rub', me, m)
def pellicule_():
    im = Image.new('RGB', (480, 200), '#0c0d13'); d = ImageDraw.Draw(im); C = ('#ff8f3a', '#3fb6ff', '#ffd23f'); [d.rounded_rectangle([8 + 160 * i, 42, 150 + 160 * i, 158], 8, fill=C[i]) for i in range(3)]; [d.rounded_rectangle([6 + 40 * i, y, 26 + 40 * i, y + 18], 5, fill='#cfd4e2') for i in range(12) for y in (12, 170)]; return brute_image('pell', image_png(im, 'pell'), .3)
def pancarte(nom, n, x, z, y=-1.15):
    """l'ardoise du suspect, pendue devant lui"""
    l = 2.7; O = [bloc(l, .07, .98, 0, 0, 0, 'noir', .03, .02), ecrit(nom, .52 if len(nom) < 12 else .43, 'gravure', 0, -.05, .60), ecrit(f'SUSPECT N° {n}', .25, 'gravure', 0, -.05, .22)]; return groupe(O, x, y, z)
def le_montage():
    """la bobine de montage, l'air mauvais, et son sac plein de soirées volées"""
    p = vide(); alu = matiere('alu', '#c9d0dd', .40, metal=.55, bosse=(200, .04)); T_ = [(.90 * math.cos(a), .86 * math.sin(a), .36) for a in [math.pi / 2 + 2 * math.pi * k / 5 for k in range(5)]]; O = []; c = vide(0, 0, 2.35)
    for y in (-.42, .42): d = troue(1.62, .10, T_, alu); d.rotation_euler = (R(90), 0, 0); d.location = (0, y, 0); O.append(d)
    O += [tube(1.34, .74, 0, 0, 0, 'noir', rx=90, c=72), tube(.20, 1.06, 0, 0, 0, 'sombre', rx=90, c=40)]; attacher(O, c); c.parent = p; m = pellicule_(); P = [(1.34 * math.cos(a), 2.35 + 1.34 * math.sin(a)) for a in np.linspace(math.pi * .5, 0, 12)] + [(1.36 + .10 * math.sin(q * 5), 2.35 - 1.9 * q) for q in np.linspace(.08, 1, 14)] + [(1.45 + 1.5 * q + .25 * math.sin(q * 9), .42 - .38 * min(1, q * 2.2) + .16 * abs(math.sin(q * 7))) for q in np.linspace(.08, 1, 16)]; r = ruban(P, .70, m); r.parent = p
    [setattr(b, 'parent', p) for b in (bloc(.9, .9, .50, -.72, 0, 0, 'noir', .2, .1), bloc(.9, .9, .50, .55, 0, 0, 'noir', .2, .1))]; Y = yeux(p, 0, -.62, 2.95, .40, .46, (0, 0), .22, 'rouge', 16); return p, Y, c
def sac():
    """un sac de voleur, en toile"""
    m = matiere('toile', '#d9d2c0', .85, bosse=(60, .5)); s = tournee([(0, .02), (.55, .02), (.86, .22), (1.0, .62), (.92, 1.08), (.62, 1.42), (.30, 1.58), (.24, 1.68), (.36, 1.90), (.30, 1.92), (0, 1.80)], m, 64); doux(s); n = brut(tore(.27, .06), ma('rouge')); n.location.z = 1.66
    O = [s, n]; [O.append(ecrit(t, .33, 'encre', 0, -.985, 1.10 - .33 * i, ep=.02, biseau=.0)) for i, t in enumerate(('TES', 'SOIRÉES'))]; [setattr(o, 'visible_shadow', False) for o in O[2:]]; return groupe(O)   # sans ombre : le mot reste net sur la toile
def mur_police():
    """le mur gradué, le sol gris, la lampe dure"""
    ambiance('studio_small_09', .05, 20); m = matiere('mur', '#c9ccd2', .7, bosse=(3, .15)); w = plan(60, 30, 0, 2.3, 8, 90, m=m); plan(60, 40, 0, -12, 0, m=matiere('sol', '#3a4152', .35, vernis=.3, bosse=(8, .1)))
    for i in range(9):
        z = .9 + i * .82; q = bloc(40, .03, .045 if i % 2 else .09, 0, 2.27, z, 'encre', .005, .004)
        if i % 2 == 0:
            for x in (-6.6, -2.15, 2.15, 6.6): ecrit(f'{100 + i * 20 // 2 + i * 10}', .52, 'encre', x, 2.27, z + .36, ep=.004, biseau=0)
    projecteur(0, -13, 9.5, (0, 0, 2.9), 9500, '#fff3dc', 72, .30, .35); aire(0, -13, 3, 420, 6, '#dfe6ff', (0, 0, 2.2)); aire(-9, -7, 5, 260, 4, '#6f92ff', (0, 0, 2)); aire(9, -7, 5, 200, 4, '#6f92ff', (0, 0, 2))
def rang(n):
    def fn():
        mur_police(); a1, y1, bob = le_montage(); a1.location.x = -3.75; a1.scale = (.98,) * 3; pancarte("LE MONTAGE", 1, -3.75, .55); s = sac(); s.location = (-5.55, -2.3, 0); s.rotation_euler.z = R(14); a2, y2 = la_panne(); a2.rotation_euler = (0, R(-5), 0); pancarte("LA PANNE D'IDÉES", 2, 0, .75, -1.55); a3, y3 = la_flemme(); a3.location.x = 3.85; pancarte('LA GROSSE FLEMME', 3, 3.85, .22, -2.0); lu = ponctuelle(0, -.2, 3.2, 0, '#ffc85a', .5); c = camera(0, -16, 3)
        def a(t):
            cadrer(c, n, t); cl = lambda *I: max([0] + [1 - abs(t - i) / .09 for i in I if abs(t - i) < .09]); b = cl(.9, 2.1); regler_yeux(y1, (.5 * math.sin(t * 2.6), .05), .22 + .78 * b, 16); regler_yeux(y2, (-.4 * math.sin(t * 1.7), -.25), .42 + .58 * cl(1.3), -20); regler_yeux(y3, (0, -.5), .80 + .17 * math.sin(t * 1.6), -6); bob.rotation_euler.y = R(40 * t); q = 1 + .018 * math.sin(t * 2.2); a3.scale = (1 / q ** .5, 1 / q ** .5, q)
        return a
    return fn
def rue(nuit_=1.0):
    ambiance('dresden_station_night', .10 * nuit_, 100, '4k')
def scene():
    """la chaîne à terre : la craie, les numéros jaunes, le ruban de police, le bitume mouillé"""
    rue(); s = plan(70, 70, 0, 6, 0, m=texture('asphalt_02', '2k', .42, rug=.22, teinte='#9aa6c4', projection='OBJET')); s['miroir'] = 5.0; q, e = tel('film', 'nuit'); q.rotation_euler = (R(-90), 0, R(-14)); q.location = (-.45, -1.7, .20); cr = matiere('craie', '#f4f6fb', .9, bosse=(40, .8), emission=.12); r = random.Random(3); P = []
    l, h, ra = 1.50, 2.58, .55; B_ = [(l - ra + ra * math.cos(a), h - ra + ra * math.sin(a)) for a in np.linspace(0, math.pi / 2, 7)] + [(-l + ra + ra * math.cos(a), h - ra + ra * math.sin(a)) for a in np.linspace(math.pi / 2, math.pi, 7)] + [(-l + ra + ra * math.cos(a), -h + ra + ra * math.sin(a)) for a in np.linspace(math.pi, 1.5 * math.pi, 7)] + [(l - ra + ra * math.cos(a), -h + ra + ra * math.sin(a)) for a in np.linspace(1.5 * math.pi, 2 * math.pi, 7)]; g = R(-14); O = Vector((-.45, -1.7, 0)) + Vector((-math.sin(g) * 2.2, math.cos(g) * 2.2, 0)); W = [(O.x + (x + r.uniform(-.04, .04)) * math.cos(g) - y * math.sin(g), O.y + (x + r.uniform(-.04, .04)) * math.sin(g) + y * math.cos(g)) for x, y in B_ + B_[:1]]; V, F = [], []
    for i, (x, y) in enumerate(W): a, b = W[max(0, i - 1)], W[min(len(W) - 1, i + 1)]; d = Vector((b[0] - a[0], b[1] - a[1])).normalized(); w = .065 + r.uniform(-.02, .02); V += [(x - d.y * w, y + d.x * w, .012), (x + d.y * w, y - d.x * w, .012)]
    F = [(2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2) for i in range(len(W) - 1)]; me = bpy.data.meshes.new('craie'); me.from_pydata(V, [], F); objet('craie', me, cr)
    for i, (x, y, rz) in enumerate(((2.25, -.9, 12), (-2.7, 2.6, -18))): p = vide(x, y, 0, rz=rz); K = [bloc(.95, .05, 1.05, 0, -.28, 0, 'jaune', .03, .02, rx=-15), bloc(.95, .05, 1.05, 0, .28, 0, 'jaune', .03, .02, rx=15)]; n = ecrit(str(i + 1), .85, 'noir', 0, -.19, .50); n.rotation_euler = (R(75), 0, 0); attacher([*K, n], p)
    im = Image.new('RGB', (2400, 150), '#ffc81e'); d = ImageDraw.Draw(im); [d.text((30 + 600 * i, 75), 'ZONE INTERDITE', font=police(86, 'Oswald'), fill='#10131c', anchor='lm') for i in range(4)]; m = brute_image('ruban', image_png(im, 'ruban'), .35); rb = []
    for x0, y0, z0, x1, y1, z1 in ((-7, 4.6, 1.5, 7, 3.0, 1.2), (-6, -4.1, 1.6, 7.5, -2.6, 1.9)):
        V, F, n = [], [], 60; me = bpy.data.meshes.new('rb')
        for i in range(n + 1): k = i / n; x, y, z = x0 + (x1 - x0) * k, y0 + (y1 - y0) * k, z0 + (z1 - z0) * k - .35 * math.sin(math.pi * k); a = R(48 + 26 * math.sin(k * 8)); V += [(x, y - .22 * math.cos(a), z - .22 * math.sin(a)), (x, y + .22 * math.cos(a), z + .22 * math.sin(a))]
        F = [(2 * i, 2 * i + 2, 2 * i + 3, 2 * i + 1) for i in range(n)]; me.from_pydata(V, [], F); uv = me.uv_layers.new(name='uv'); [setattr(uv.data[li], 'uv', ((vi // 2) / n, vi % 2)) for f in me.polygons for li, vi in zip(f.loop_indices, f.vertices)]; [setattr(f, 'use_smooth', True) for f in me.polygons]; rb.append(objet('rb', me, m))
    aire(5, 7, 8, 1500, 2.5, '#ffb765', (0, 0, 0)); aire(-2, -6, 10, 900, 5, '#a9c0ff', (0, 0, 0)); g1, g2 = aire(-9, 5, 3.0, 0, 2, '#2f62ff', (0, 0, 0)), aire(9, -4, 3.0, 0, 2, '#2f62ff', (0, 0, 0)); c = camera(0, -6, 8)
    def a(t): cadrer(c, 'scene', t); f = lambda q: max(0, math.sin(q)) ** 3; g1.data.energy = 5200 * f(t * 8.2); g2.data.energy = 4400 * f(t * 8.2 + math.pi)
    return a
def chapeau(e=1.0):
    """le chapeau du détective : bleu nuit, lisse, son ruban jaune"""
    m = matiere('chapeau', '#1c2a5e', .55, sousp=.02); P = [(0, .98), (.35, 1.0), (.66, .98), (.80, .86), (.86, .62), (.90, .30), (.92, .06), (1.10, .0), (1.40, .02), (1.62, .10), (1.66, .13), (1.62, .07), (1.40, -.03), (1.05, -.05), (0, -.05)]; o = tournee(P, m, 80)
    for v in o.data.vertices:
        x, y, z = v.co; r = math.hypot(x, y)
        if z > .55: k = (z - .55) / .45; y0 = y; x *= 1 - .16 * k * (1 if y < 0 else .4); z -= .34 * k * math.exp(-(x / .20) ** 2) * (1 if abs(y) < .8 else .7); 
        if r > 1.0: z += .16 * abs(x) ** 2 / 1.6 - (.12 if y < 0 else -.06) * (r - 1) * abs(y) / r
        v.co = (x * .98, y * 1.05, z)
    b = tournee([(.905, .06), (.925, .07), (.905, .32), (.88, .33)], 'jaune', 80); b.scale = (.985, 1.055, 1); return groupe([o, b], e=e)
def loupe(e=1.0):
    v = matiere('lentille', '#dff1ff', .02, transmission=1.0); v.node_tree.nodes['Principled BSDF'].inputs['IOR'].default_value = 1.12; a = brut(tore(.62, .07), ma('or')); a.rotation_euler = (R(90), 0, 0); l = tube(.60, .06, 0, 0, 0, v, rx=90, b=.02, c=64); m = tube(.095, 1.15, 0, 0, -1.30, 'noir', c=32); n = tube(.11, .14, 0, 0, -.74, 'or', c=32); return groupe([a, l, m, n], e=e)
def bureau(force=1.0):
    """le bureau du détective : la lampe, et la lumière de la rue à travers les stores"""
    ambiance('dresden_station_night', .05, 100, '4k'); plan(40, 24, 0, 5, 0, m=matiere('plateau', '#1b2338', .24, vernis=.5, bosse=(40, .06)))['miroir'] = 3.0; plan(40, 24, 0, 7.5, 10, 90, m=matiere('fond', '#5d6d92', .75, bosse=(2, .2))); [bloc(14, .5, .035, 0, -.6, 3.0 + i * .52, 'noir', .01, .005, rx=38).__setattr__('location', (-7.5, .4, 4.2 + i * .50)) for i in range(0)]
    s = projecteur(-12, -8.5, 9.5, (1.5, 7.5, 4.6), 9000 * force, '#7fa6ff', 40, .1, .03)   # les stores : des lamelles devant la lampe de la rue
    for i in range(16): d = (Vector((1.5, 7.5, 4.6)) - Vector((-12, -8.5, 9.5))).normalized(); q = Vector((-12, -8.5, 9.5)) + d * 3.0; l = bloc(4.6, .02, .10, 0, 0, 0, 'noir', .005, .002); l.location = q + Vector((0, 0, -1.45 + .19 * i)); l.rotation_euler = (0, 0, R(-41)); l.visible_camera = False; l.visible_glossy = False
    aire(3.6, -3.4, 6.4, 900 * force, 1.6, '#ffc27a', (0, 0, 1.4)); aire(-5, -9, 5, 620 * force, 4, '#a9beff', (0, 0, 1.6)); aire(0, 5.5, 7.5, 420 * force, 3, '#ffb765', (0, 0, 2.0))
def detective():
    p, ch = portable(104); h = chapeau(1.02); h.parent = ch; h.location = (0, .05, 2.02); h.rotation_euler = (R(8), R(-5), 0); return p, ch, h
def resolu():
    bureau(); p, ch, h = detective(); l = loupe(.98); c = camera(0, -8, 3); dossiers()
    def a(t): cadrer(c, 'resolu', t); l.location = EP.lentille(t); l.rotation_euler = (R(-6), R(22), R(6)); q = max(0, t - EP.PAR); h.location.z = 2.02 + .42 * abs(math.sin(min(q, .55) / .55 * math.pi)); h.rotation_euler = (R(8), R(-5 + 14 * math.sin(min(q, .55) / .55 * math.pi)), 0)
    return a
def dossiers():
    """des chemises en carton, et une tasse"""
    for x, y, rz, m, n in ((-2.9, 1.5, 14, 'jaune', 4), (3.0, 1.9, -12, 'rouge', 3)): [bloc(1.7, 2.2, .10, x + .05 * math.sin(i * 3), y, .11 * i, m if i % 2 == 0 else 'papier', .04, .015, rz=rz + 4 * math.sin(i * 5)) for i in range(n)]
def paie():
    bureau(); p, ch, h = detective(); dossiers(); c = camera(0, -8, 3)
    def a(t): cadrer(c, 'paie', t); s = lisse_((t - .15) / .3) * (1 - lisse_((t - 1.0) / .35)); h.location.z = 2.02 + .55 * s; h.rotation_euler = (R(8 - 16 * s), R(-5 + 12 * s), 0)
    return a
def preuves():
    """les quatre pièces à conviction, éclairées une par une"""
    bureau(.8); S_ = []; po = ((-1.30, 1.7, 1.95), (1.30, 1.7, 1.95), (-1.35, -.55, 0), (1.35, -.55, 0))
    for i, ((x, y, z), f, e) in enumerate(zip(po, (lambda: idee(1.4), lambda: feuille(1.15, 1.5, 'IL ÉTAIT UNE FOIS'), lambda: voix(.60), lambda: montage()[0]), (1.45, 1.22, None, 1.12))):
        if z: bloc(2.5, 2.2, z, x, y, 0, 'nuit', .08, .04)
        o = f(); o.location = (x, y, z + (.25 if i == 2 else .02)); o.rotation_euler = (R(-4) if i in (1, 3) else 0, 0, R((8, -8, 10, -10)[i])); e and setattr(o, 'scale', (e, e, e)); p = vide(x + (.80 if i % 2 else -.80), y - .92, z); n = ecrit(str(i + 1), .42, 'noir', 0, -.10, .27); n.rotation_euler = (R(75), 0, 0); attacher([bloc(.50, .03, .56, 0, -.14, 0, 'jaune', .02, .01, rx=-15), bloc(.50, .03, .56, 0, .14, 0, 'jaune', .02, .01, rx=15), n], p); S_.append((projecteur(x + .4, y - 3.6, 7.5, (x, y, z + .8), 0, '#ffe3b0', 24, .35, .12), o, Vector(o.location)))
    c = camera(0, -10, 5)
    def a(t):
        cadrer(c, 'preuves', t)
        for (l, o, q), x in zip(S_, EP.VUS): k = min(1, max(0, (t - x) / .06)); l.data.energy = 1500 * k; w = max(0, t - x); o.location = q + Vector((0, 0, .32 * abs(math.sin(min(w, .42) / .42 * math.pi))))
    return a
EP_REGARD = EP.REGARD
def libre():
    """la porte de la cellule s'ouvre sur un grand parc au soleil"""
    lieu('spiaggia_di_mondello', EP_REGARD, 1.0, '4k', 0); mu = matiere('beton', '#565c68', .85, bosse=(1.2, .6)); l, h = 2.5, 7.4; E = 16
    for x0, x1, z0, z1 in ((-E, -l, -1, 14), (l, E, -1, 14), (-l, l, h, 14)): bloc(x1 - x0, .9, z1 - z0, (x0 + x1) / 2, .45, z0, mu, .02, .03)
    plan(40, 22, 0, -11, 0, m=matiere('sol', '#474c57', .5, bosse=(2, .4))); plan(40, 22, 0, -11, 12.5, 180, m=mu); [plan(24, 14, s * 5.2, -11, 6, 90, 0, 90, m=mu) for s in (-1, 1)]; g = vide(0, -.10, 0); O = [bloc(2 * l + .3, .22, .28, 0, 0, z, 'sombre', .04, .03) for z in (.02, 3.5, h - .28)] + [tube(.115, h, -l + .28 + i * (2 * l - .56) / 7, 0, h / 2, 'acier', c=24) for i in range(8)] + [bloc(.9, .34, 1.1, l - .55, -.02, 3.05, 'sombre', .06, .04), tube(.13, .10, l - .55, -.21, 3.75, 'or', rx=90, c=24)]; attacher(O, g); bloc(14, .3, .22, 2, -.12, h + .02, 'acier', .03, .03)
    aire(-3, -12, 9, 150, 5, '#8fa6d8', (0, 0, 3)); so = soleil((-.25, -1, -.62), 5.5, '#ffe2b0', 1.2); c = camera(0, -10, 3)
    def a(t): cadrer(c, 'libre', t); k = lisse_((t - EP.OUVRE) / .55); g.location.x = 5.1 * k + .05 * math.exp(-max(0, t - EP.OUVRE - .55) * 12) * math.sin(max(0, t - EP.OUVRE - .55) * 60)
    return a
PRISES = {'scene': scene, **{n: rang(n) for n in ('rang', 's1', 's2', 's3')}, 'resolu': resolu, 'preuves': preuves, 'paie': paie, 'libre': libre}
PRISES = {n: (f, EP.D[n], EP.images(n)) for n, f in PRISES.items()}
if __name__ == '__main__': lancer(PRISES, detoure=True)
