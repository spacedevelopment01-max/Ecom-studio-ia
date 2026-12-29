"""Film 10, « En cuisine ! » : inox, marbre blanc et cuivre ; l'idée sur la glace, le texte au poivre, le montage au couteau, la pincée de voix, et Clap en toque."""
from objets import *
from personnages import coul, marbre
import cuisine_plans as CP
def cadrer(c, n, t): p, v, f, net, o = CP.CAM[n](t); viser(c, p, v, f, net, o)
def inox(): return M.setdefault('inox', M.get('inox') or matiere('inox', '#aab2bf', .24, metal=1, bosse=(240, .03)))
def cuivre(): return M.setdefault('cuivre', M.get('cuivre') or matiere('cuivre', '#e08a5a', .22, metal=1, bosse=(90, .05)))
def carrelage():
    """des carreaux émaillés vert émeraude, à joints clairs, posés comme dans les brasseries"""
    m = matiere('carrelage', '#0f8a72', .10, vernis=1.0); t = m.node_tree; b = t.nodes['Principled BSDF']; N = t.nodes.new; c = N('ShaderNodeNewGeometry'); s = N('ShaderNodeSeparateXYZ'); q = N('ShaderNodeCombineXYZ'); t.links.new(c.outputs['Position'], s.inputs[0]); t.links.new(s.outputs[0], q.inputs[0]); t.links.new(s.outputs[2], q.inputs[1]); k = N('ShaderNodeTexBrick')
    for a, v in (('Color1', coul('#12947a')), ('Color2', coul('#0a6f60')), ('Mortar', coul('#dfeee9')), ('Scale', 1.0), ('Mortar Size', .022), ('Mortar Smooth', .4), ('Brick Width', 1.30), ('Row Height', .52)): k.inputs[a].default_value = v
    t.links.new(q.outputs[0], k.inputs['Vector']); t.links.new(k.outputs['Color'], b.inputs['Base Color']); n = N('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = 1.4; t.links.new(c.outputs['Position'], n.inputs['Vector']); bu = N('ShaderNodeBump'); bu.inputs['Strength'].default_value = .55; bu.inputs['Distance'].default_value = .05; bu.invert = True; ad = N('ShaderNodeMath'); ad.operation = 'MULTIPLY_ADD'; ad.inputs[1].default_value = .35; t.links.new(n.outputs[0], ad.inputs[0]); t.links.new(k.outputs['Fac'], ad.inputs[2]); t.links.new(ad.outputs[0], bu.inputs['Height']); t.links.new(bu.outputs[0], b.inputs['Normal']); return m
def casserole(r=.85, h=.62, m=None, e=1.0):
    m = m or cuivre(); o = tournee([(0, 0), (r * .94, 0), (r, .08), (r, h), (r + .05, h + .02), (r + .05, h + .06), (r - .04, h + .05), (r - .05, .10), (0, .06)], m, 72); return groupe([o, barre((r, 0, h * .8), (r + 1.55, 0, h * .95), .075, inox()), rond(.10, r + 1.58, 0, h * .96, inox(), 20)], e=e)
def poele(r=1.55):
    n = matiere('fonte', '#20242c', .38, vernis=.4, bosse=(180, .05)); o = tournee([(0, 0), (r * .80, 0), (r * .90, .05), (r, .40), (r + .04, .44), (r - .02, .45), (r * .86, .09), (0, .07)], n, 96); return groupe([o, bloc(1.9, .26, .13, r + .86, 0, .33, 'noir', .10, .05, ry=-6), tube(.075, .10, r + .06, 0, .36, inox(), ry=90)])
def cuisine_(mur=5.2, chaud=1.0, plan_=True):
    """la cuisine d'un grand restaurant : plan en inox, carrelage blanc, cuivres pendus, lampes de passe"""
    ambiance('studio_small_09', .20, 30); s = plan(40, 14, 0, -1.8, 0, m=marbre('comptoir', '#f5f3ee', '#b9b3a6', .13, 7)); s['miroir'] = 4.0; plan(60, 26, 0, mur, 9, 90, m=carrelage()); b = tube(.055, 26, 0, mur - .8, 6.1, inox(), ry=90, c=20); bloc(26, 1.3, .10, 0, mur - .7, 7.6, inox(), .03, .02)
    for i, (x, r) in enumerate(((-5.4, .9), (-3.1, 1.1), (3.0, 1.0), (5.3, .8))): p = casserole(r, .5); p.rotation_euler = (R(90), R(-90), 0); p.location = (x, mur - .85, 4.25 - .2 * (i % 2))
    for i, x in enumerate((-4.6, -2.4, .2, 2.6, 4.8)): p = casserole(.75 + .12 * (i % 3), .75, inox() if i % 2 else None); p.location = (x, mur - .7, 7.72); p.rotation_euler.z = R(-70 + 25 * i)
    aire(-4.5, -6, 8.5, 850 * chaud, 3, '#ffe0b5', (0, 0, 1.6)); aire(5, -7, 6, 420, 4, '#cfe0ff', (0, 0, 1.6)); aire(0, 1.5, 8.5, 900 * chaud, 6, '#fff0dc', (0, 5.0, 3.6)); aire(0, 3.6, 6.5, 260, 3, '#ffd29a', (0, 0, 1.6))
def lampe_passe(x, y, z):
    o = tournee([(.10, .95), (.14, .90), (.16, .62), (.72, .10), (.76, .0), (.70, .02), (.10, .60), (0, .62)], cuivre(), 64); o.location = (x, y, z); b = rond(.24, x, y, z + .14, emission('chaude', '#ff9a3c', 16), 24); barre((x, y, z + .9), (x, y, z + 9), .02, 'noir'); l = ponctuelle(x, y, z - .05, 70, '#ffb469', .2); return o
def ticket(L_, l=1.9, h=2.7):
    im = Image.new('RGB', (570, int(570 * h / l)), '#fffdf5'); d = ImageDraw.Draw(im); y = 60
    for s, t, c in L_:
        while police(t).getlength(s) > 510: t -= 2
        d.text((285, y + t / 2), s, font=police(t), fill=c, anchor='mm'); y += int(t * 1.32)
    d.line([(40, y + 6), (530, y + 6)], fill='#9aa0ad', width=5); [d.rectangle([60 + 14 * i, y + 40, 60 + 14 * i + (4 + (i * 7) % 7), y + 110], fill='#1b2140') for i in range(32)] if y + 120 < im.size[1] else None
    V, F = [], []; n = 14; me = bpy.data.meshes.new('ticket')
    for i in range(n + 1): k = i / n; z = -h * k; V += [(-l / 2, -.10 * math.sin(k * 3.0) * k, z), (l / 2, -.10 * math.sin(k * 3.0) * k, z)]
    F = [(2 * i, 2 * i + 2, 2 * i + 3, 2 * i + 1) for i in range(n)]; me.from_pydata(V, [], F); uv = me.uv_layers.new(name='uv'); [setattr(uv.data[li], 'uv', (vi % 2, 1 - (vi // 2) / n)) for f in me.polygons for li, vi in zip(f.loop_indices, f.vertices)]; [setattr(f, 'use_smooth', True) for f in me.polygons]; return objet('ticket', me, brute_image('ticket' + L_[0][0][:3], image_png(im, 'ticket' + L_[0][0][:3]), .6))
def sonnette(e=1.0): return groupe([tournee([(0, 0), (.62, 0), (.62, .10), (.56, .14), (0, .14)], 'noir', 64), tournee([(.52, .16), (.52, .22), (.48, .40), (.36, .56), (.16, .66), (0, .68)], inox(), 64), tube(.05, .16, 0, 0, .74, 'or', c=20), rond(.09, 0, 0, .84, 'or', 24)], e=e)
def passe():
    """la commande arrive au passe : une vidéo !"""
    cuisine_(); bloc(16, .34, .16, 0, 0, 4.95, inox(), .05, .03); bloc(16, .10, .10, 0, -.20, 4.88, 'rouge', .03, .02); tk = ticket((('TABLE 7', 74, '#1b2140'), ('1 VIDÉO', 150, '#e0262f'), ('bien relevée', 66, '#1b2140'), ('TOUT DE SUITE !', 80, '#1b2140')), 2.3, 3.1); [(lambda o: setattr(o, 'location', (x, -.10, 4.86)))(ticket(((n, 70, '#9aa0ad'),), 1.2, 1.7)) for x, n in ((-3.4, 'fait'), (3.5, 'fait '))]
    so = sonnette(1.15); so.location = (1.75, -1.9, .02); [lampe_passe(x, .9, 5.7) for x in (-2.4, 2.4)]; a_ = pile_assiettes(5); a_.location = (-2.15, -1.2, 0); c = camera(0, -11, 3); tete = [o for o in so.children][-1]
    def a(t): cadrer(c, 'passe', t); r = t - CP.TICKET; k = ressort(r / .35, 7, 6) if r > 0 else 0; tk.location = (0, -.30, 4.92 + 3.4 * (1 - k)); tk.rotation_euler = (R(14 * math.exp(-max(0, r) * 5) * math.sin(max(0, r) * 16)), 0, R(3 * math.exp(-max(0, r) * 4) * math.sin(max(0, r) * 12)))
    return a
def assiette(r=1.0, m='blanc'): return tournee([(0, .03), (r * .55, .03), (r * .62, .06), (r * .95, .17), (r, .19), (r * .985, .215), (r * .93, .20), (r * .60, .10), (0, .085)], ma(m), 96)
def pile_assiettes(n, r=1.0, bouge=0.0):
    p = vide(); x = random.Random(3)
    for i in range(n): o = assiette(r); o.location = (x.uniform(-1, 1) * bouge, x.uniform(-1, 1) * bouge * .5, .125 * i); o.parent = p
    return p
def feuille_menthe():
    V, F = [], []; n, k = 10, 4
    for i in range(n + 1):
        a = i / n
        for j in range(k + 1): b = j / k * 2 - 1; w = .26 * math.sin(math.pi * a ** .8) ** .8 * (1 + .10 * math.sin(a * 40)); V.append((b * w, a * .95, .16 * math.sin(a * 2.6) + .10 * abs(b)))
    F = [(i * (k + 1) + j, i * (k + 1) + j + 1, (i + 1) * (k + 1) + j + 1, (i + 1) * (k + 1) + j) for i in range(n) for j in range(k)]; me = bpy.data.meshes.new('menthe'); me.from_pydata(V, [], F); [setattr(f, 'use_smooth', True) for f in me.polygons]; o = objet('menthe', me, M.setdefault('menthe', M.get('menthe') or matiere('menthe', '#37b34a', .45, sousp=.08, bosse=(20, .5)))); s = o.modifiers.new('e', 'SOLIDIFY'); s.thickness = .02; return o
def fraiche():
    """l'idée bien fraîche, posée sur la glace"""
    cuisine_(); tournee([(0, 0), (1.9, 0), (2.25, .55), (2.33, .60), (2.30, .66), (2.20, .62), (1.85, .10), (0, .10)], inox(), 96); g = matiere('glacon', '#eefaff', .04, transmission=.88, vernis=1.0); B_ = g.node_tree.nodes['Principled BSDF']; B_.inputs['IOR'].default_value = 1.25; B_.inputs['Emission Color'].default_value = coul('#bfe9ff'); B_.inputs['Emission Strength'].default_value = .22; r = random.Random(6)
    for i in range(70): a, d = r.uniform(0, 6.28), 1.85 * r.random() ** .5; q = r.uniform(.17, .30); o = bloc(q * 1.9, q * 1.7, q * 1.5, d * math.cos(a), d * math.sin(a), .30 + .42 * (1 - (d / 1.9) ** 2) + r.uniform(-.06, .12), g, .06, .05, r.uniform(-50, 50), r.uniform(-50, 50), r.uniform(0, 90))
    for x, y, z, rz in ((-1.05, -1.0, .80, 40), (-.75, -1.2, .82, -10), (1.15, -.85, .80, -60), (.85, -1.15, .78, 15)): o = feuille_menthe(); o.location = (x, y, z); o.rotation_euler = (R(18), 0, R(rz)); 
    for x, y, rz in ((1.45, .1, 20), (-1.5, .05, -30)): o = groupe([tube(.46, .12, 0, 0, 0, 'jaune', rx=70, c=48), tube(.40, .125, 0, 0, 0, matiere('citron', '#fff3b0', .3, sousp=.1), rx=70, c=48)], x, y, .98, rz=rz)
    i_ = idee(1.5); i_.scale = (1.85,) * 3; c = camera(0, -8, 3)
    def a(t): cadrer(c, 'fraiche', t); k = min(1, max(0, (t + .10) / .30)); r_ = max(0, t - .20); i_.location = (0, -.05, 1.02 + 3.4 * (1 - k * k) + .22 * abs(math.sin(min(r_ / .30, 1) * math.pi)) * (r_ < .30)); i_.rotation_euler = (0, R(-7 + 14 * (1 - k)), 0)
    return a
def piment(l=1.7, r=.19):
    P = [(0, 0)] + [(r * math.sin(math.pi * min(1, .15 + .85 * k)) ** .6 * (1.05 - .55 * k), l * k) for k in np.linspace(.04, .97, 14)] + [(0, l)]; o = tournee(P, matiere('piment', '#e01222', .16, vernis=1.0), 28)
    for v in o.data.vertices: k = v.co.z / l; v.co.x += .55 * k * k
    q = fil([(0, 0, .02), (0, 0, -.12), (-.10, 0, -.34)], .045, matiere('queue', '#2f8a3a', .5)); c = tube(.13, .08, 0, 0, -.0, M.get('queue') or 'vert', c=16); return groupe([o, q, c])
def moulin():
    """le moulin à poivre, en inox et rouge laqué"""
    return groupe([tournee([(0, 0), (.42, 0), (.44, .08), (.40, .30), (.26, .75), (.24, 1.05), (.32, 1.40), (.34, 1.62), (0, 1.62)], 'rouge', 64), tube(.35, .10, 0, 0, 1.67, inox(), c=48), tournee([(.34, 1.72), (.36, 1.86), (.30, 2.10), (.16, 2.26), (0, 2.30)], 'rouge', 64), rond(.12, 0, 0, 2.38, inox(), 24)])
def releve():
    """le texte bien relevé : du piment et du poivre"""
    cuisine_(); assiette(1.9); f = feuille(1.75, 2.30, 'IL ÉTAIT UNE FOIS'); f.location = (0, .15, .16); f.rotation_euler = (R(-6), 0, R(-4)); P = []
    for x, y, z, e in ((-1.15, -.55, .30, (75, 60, 10)), (1.10, -.60, .30, (80, -70, 170)), (.35, -.95, .28, (90, 95, -8))): o = piment(); o.location = (x, y, z); o.rotation_euler = tuple(R(q) for q in e)
    m = moulin(); m.scale = (.95,) * 3; c = camera(0, -8, 3); gr = []; r = random.Random(4); no = matiere('poivre', '#1a1512', .6)
    for i in range(46): o = rond(r.uniform(.016, .032), 0, 0, 0, no, 8); gr.append((o, r.uniform(-.75, .75), r.uniform(-.7, .25), r.uniform(0, .6)))
    def a(t):
        cadrer(c, 'releve', t); m.location = (1.45 + .05 * math.sin(t * 24), -.35, 4.30 + .04 * math.sin(t * 20)); m.rotation_euler = (0, R(-138 + 4 * math.sin(t * 12)), R(20 * math.sin(t * 11)))
        for o, x, y, d in gr: s = (t + d * 1.6) % .62; o.location = (-.10 + x * (.25 + s), -.55 + y, max(.24, 3.05 - 1.0 * s - 7.0 * s * s))
    return a
def couteau():
    P = [(-2.35, .0), (-2.05, -.16), (-1.2, -.30), (0, -.36), (.75, -.36), (.75, .36), (-1.2, .34), (-1.95, .20)]; n = len(P); V = [(x, y, z) for y in (-.022, .022) for x, z in P]; me = bpy.data.meshes.new('lame'); me.from_pydata(V, [], [tuple(range(n)), tuple(range(2 * n - 1, n - 1, -1))] + [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)]); la = objet('lame', me, matiere('lame', '#eef2f8', .30, metal=.65)); b = la.modifiers.new('b', 'BEVEL'); b.width = .012; b.segments = 2
    return groupe([la, bloc(.26, .20, .66, .86, 0, -.33, inox(), .05, .04), bloc(1.75, .22, .40, 1.80, 0, -.16, 'noir', .12, .07), *[tube(.055, .24, x, 0, .05, inox(), rx=90, c=16) for x in (1.35, 1.85, 2.35)]])
def coupe():
    """le montage, coupé au couteau : tac, tac, tac"""
    cuisine_(); bloc(6.4, 3.0, .26, .1, 0, 0, matiere('planche', '#f4f2ee', .16, vernis=.6, bosse=(3, .05)), .14, .06); im = Image.new('RGB', (1600, 400), '#0c0d13'); d = ImageDraw.Draw(im); C_ = ('#ff8f3a', '#3fb6ff', '#ffd23f', '#e0262f', '#38c172', '#8a5cf0', '#ff8f3a', '#3fb6ff'); [d.rounded_rectangle([14 + 200 * i, 78, 186 + 200 * i, 322], 14, fill=C_[i]) for i in range(8)]; [d.polygon([(76 + 200 * i, 150), (76 + 200 * i, 250), (146 + 200 * i, 200)], fill='#ffffff') for i in range(8)]; [d.rounded_rectangle([12 + 50 * i, y, 38 + 50 * i, y + 34], 8, fill='#e9ecf4') for i in range(32) for y in (20, 346)]; m = brute_image('pell2', image_png(im, 'pell2'), .28); PA = []
    X = (-2.5, -1.25, 0, 1.25, 2.5)   # quatre morceaux ; les trois coups tombent entre eux
    for i in range(4): q = vide((X[i] + X[i + 1]) / 2, -.05, .27); o = bloc(1.245, 1.30, .17, 0, 0, 0, 'noir', .03, .02); e = panneau(1.22, 1.24, m, .02); uv = e.data.uv_layers.active.data; [setattr(l, 'uv', ((i + l.uv[0]) / 4, l.uv[1])) for l in uv]; e.rotation_euler = (R(-90), 0, 0); e.location = (0, 0, .180); [setattr(z, 'parent', q) for z in (o, e)]; PA.append(q)
    k_ = couteau(); k_.scale = (1.05,) * 3; k_.rotation_euler = (0, 0, R(90)); c = camera(0, -8, 4); ORD = (3, 2, 1)
    def a(t):
        cadrer(c, 'coupe', t); z = 1.75; x = X[3]; pr = -9
        for n, tc in enumerate(CP.COUPS):
            if t >= tc - .30: x = X[ORD[n]] if t >= tc - .13 else X[ORD[n]] + (X[ORD[n - 1]] - X[ORD[n]]) * (1 - lisse_((t - tc + .30) / .17)) if n else X[ORD[0]]
            q = abs(t - tc) / .11; z = min(z, .66 + 1.09 * lisse_(q))
        k_.location = (x, -.55, z); k_.rotation_euler = (R(0), R(9 * (z - .66)), R(90))
        for i, q in enumerate(PA):
            dx = dz = rz = 0
            for n, tc in enumerate(CP.COUPS):
                j = ORD[n]
                if t > tc and i >= j: s = t - tc; dx += .20 * (1 - math.exp(-s * 12)); dz += .30 * abs(math.sin(min(1, s / .22) * math.pi)) * (s < .22) * (i == j); rz += 5 * (1 - math.exp(-s * 10)) * (1 if i % 2 else -1) * (i == j)
            q.location = ((X[i] + X[i + 1]) / 2 + dx - .25, -.05, .27 + dz); q.rotation_euler = (0, 0, R(rz))
    return a
def rechaud(x=0, y=0): return groupe([tournee([(0, 0), (1.5, 0), (1.5, .14), (1.40, .20), (0, .20)], 'noir', 72), tube(.62, .22, 0, 0, .18, inox(), c=48), *[bloc(.12, 1.0, .10, .95 * math.cos(a), .95 * math.sin(a), .52, 'noir', .03, .02, rz=math.degrees(a) + 90) for a in (.785, 2.356, 3.927, 5.498)], brut(tore(1.35, .06), ma('noir'))], x, y, 0)
def pincee():
    """une pincée de voix : le micro secoué comme une salière"""
    cuisine_(); r_ = rechaud(); r_.children[-1].location.z = .58; p = poele(1.75); p.location = (0, 0, .64); r = random.Random(9); O = []
    for i, (f, e, x, y, rx, rz) in enumerate(((lambda: idee(1.4), 1.05, -.75, .1, 40, 20), (lambda: feuille(.9, 1.15), .95, .55, .35, -28, -20), (lambda: montage()[0], .72, .15, -.55, -30, 10))): o = f(); o.scale = (e,) * 3; O.append((o, x, y, rx, rz))
    m = voix(.66); c = camera(0, -9, 4)
    def a(t):
        cadrer(c, 'pincee', t); q = math.sin(t * 19); m.location = (.55 + .10 * q, -.2, 4.55 + .10 * abs(q)); m.rotation_euler = (0, R(-142 + 9 * q), R(12))
        for i, (o, x, y, rx, rz) in enumerate(O): h = abs(math.sin(t * 4.2 + i * 1.1)); o.location = (x, y, .80 + .34 * h); o.rotation_euler = (R(rx * .5), R(10 * math.sin(t * 4 + i)), R(rz))
        p.rotation_euler = (0, R(1.6 * math.sin(t * 8.4)), 0)
    return a
def cloche_(): return groupe([tournee([(2.0, 0), (2.06, .05), (1.98, .12), (1.94, 1.9), (1.80, 2.9), (1.46, 3.75), (.95, 4.35), (.40, 4.62), (0, 4.68), (0, 4.62), (.38, 4.56), (.90, 4.29), (1.40, 3.70), (1.74, 2.88), (1.88, 1.9), (1.92, .12)], matiere('argent', '#e6ebf2', .08, metal=1), 128), tube(.09, .30, 0, 0, 4.78, 'or', c=24), rond(.21, 0, 0, 5.06, 'or', 32)])
def pret():
    """la cloche se lève : la vidéo est servie"""
    cuisine_(chaud=1.1); tournee([(0, 0), (2.5, .02), (2.72, .12), (2.76, .17), (2.68, .17), (2.45, .09), (0, .08)], M.get('argent') or matiere('argentp', '#e6ebf2', .08, metal=1), 128); q, e = tel('film', 'jaune'); q.scale = (.86,) * 3; q.location = (0, .1, .10); q.rotation_euler = (R(-3), 0, 0); k_ = cloche_(); [(lambda o: (setattr(o, 'location', (x, y, .16)), setattr(o, 'rotation_euler', (R(8), 0, R(rz)))))(feuille_menthe()) for x, y, rz in ((-1.35, -.7, 60), (-1.55, -.3, 95), (1.35, -.7, -50), (1.6, -.35, -95))]; c = camera(0, -10, 3)
    def a(t): cadrer(c, 'pret', t); k = lisse_((t - CP.LEVE) / .42); k_.location = (.9 * k * k, .2, .12 + 7.2 * k); k_.rotation_euler = (0, R(24 * k), 0)
    return a
def toque(e=1.0):
    """la toque du chef, bien gonflée"""
    m = matiere('toque', '#fbfcff', .85, sousp=.06, bosse=(120, .05)); b = tournee([(.80, 0), (.84, .02), (.84, .66), (.80, .70), (.74, .66), (.74, .02)], m, 80); h = tournee([(.78, .62), (.86, .74), (1.14, .98), (1.30, 1.30), (1.24, 1.62), (.96, 1.86), (.5, 1.98), (0, 2.0)], m, 128)
    for v in h.data.vertices: a = math.atan2(v.co.y, v.co.x); r = math.hypot(v.co.x, v.co.y); k = 1 + .055 * math.sin(a * 14) * min(1, r / .8); v.co.x *= k; v.co.y *= k; v.co.z += .05 * math.sin(a * 3 + 1)
    return groupe([b, h], e=e)
def chef_(ouv=102): p, ch = portable(ouv); h = toque(.92); h.parent = ch; h.location = (0, .03, 2.00); h.rotation_euler = (R(9), R(-6), 0); return p, ch, h
def chef():
    """Clap en toque ; autour de lui, tout saute dans les poêles"""
    cuisine_(); p, ch, h = chef_(); p.location = (0, -.6, 0); PO = []
    for s in (-1, 1): r_ = rechaud(s * 2.55, 1.2); r_.children[-1].location.z = .58; r_.scale = (.8,) * 3; q = poele(1.45); q.scale = (.86,) * 3; q.rotation_euler.z = R(0 if s > 0 else 180); PO.append((q, s))
    O = [(idee(1.4), .95, -1, 0), (voix(.40), None, 1, 0), (feuille(.95, 1.2), .85, -1, .5), (montage()[0], .66, 1, .5)]; [setattr(o, 'scale', (e,) * 3) for o, e, *_ in O if e]; c = camera(0, -10, 3)
    def a(t):
        cadrer(c, 'chef', t); per = .92
        for q, s in PO: f = ((t + .0) / (per / 2)) % 1; q.location = (s * 2.55, 1.2, .55 + .16 * max(0, math.sin(f * 2 * math.pi))); q.rotation_euler = (0, R((-1 if s > 0 else 1) * 5 * math.sin(f * 2 * math.pi)), R(0 if s > 0 else 180))
        for o, e, s, d in O: f = (t / per + d) % 1; o.location = (s * (2.55 - .12 * math.sin(f * 6.28)), 1.0, .85 + 3.6 * 4 * f * (1 - f)); o.rotation_euler = (0, R(s * 360 * f * f * (3 - 2 * f)), R(8 * s))
        q = max(0, t - CP.MONTRE); h.location.z = 2.0 + .30 * abs(math.sin(min(q / .5, 1) * math.pi)) * (q < .5)
    return a
def addition():
    """l'addition, sur son petit plateau d'argent"""
    cuisine_(); tournee([(0, 0), (2.2, .02), (2.4, .12), (2.44, .17), (2.36, .17), (2.14, .09), (0, .08)], matiere('argentp', '#e6ebf2', .08, metal=1), 128); tk = ticket((("L'ADDITION", 92, '#1b2140'), ('ton idée', 54, '#5b6280'), ('ton texte', 54, '#5b6280'), ('ta voix', 54, '#5b6280'), ('ton montage', 54, '#5b6280'), ('1 SEULE FOIS', 104, '#e0262f')), 2.5, 3.5); tk.location = (0, .15, 3.62); tk.rotation_euler = (R(-6), 0, R(-3)); [bloc(.10, .5, .42, x, .32, .08, 'or', .03, .02) for x in (-.7, .7)]; b = sonnette(.9); b.location = (2.1, -1.4, .02); [(lambda o: (setattr(o, 'location', (x, y, .18)), setattr(o, 'rotation_euler', (R(8), 0, R(rz)))))(feuille_menthe()) for x, y, rz in ((-1.35, -.8, 60), (-1.6, -.4, 95))]; c = camera(0, -8, 3); return lambda t: cadrer(c, 'addition', t)
def vaisselle():
    """la vaisselle est faite, elle aussi"""
    cuisine_(); P = []
    for x, y, n, r in ((-2.35, .7, 26, 1.05), (2.4, .9, 34, 1.0)): p = pile_assiettes(n, r, .05); p.location = (x, y, 0); P.append(p)
    p, ch, h = chef_(); p.location = (0, -.35, 0); e = bloc(1.0, .62, .34, -1.75, -1.9, .02, 'jaune', .10, .07, rz=18); e2 = bloc(1.0, .62, .10, -1.75, -1.9, .35, 'vert', .10, .03, rz=18); c = camera(0, -12, 3)
    def a(t):
        cadrer(c, 'vaisselle', t); h.rotation_euler = (R(9), R(-6 + 4 * math.sin(t * 5)), 0)
        for i, q in enumerate(P): q.rotation_euler = (0, R(1.1 * math.sin(t * 2.6 + i * 2)), 0)
    return a
PRISES = {n: (globals()[n], CP.D[n], CP.images(n)) for n in CP.D}
if __name__ == '__main__': lancer(PRISES, detoure=True)
