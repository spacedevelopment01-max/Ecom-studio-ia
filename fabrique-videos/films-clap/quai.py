"""Film 3, « Le quai de gare » : une rupture, la nuit, sous la pluie… avec ton logiciel de montage."""
from film3d import *
import quai_plans as QP
D_ = QP.D
def vieux(x=0, y=0, rz=0):
    """le vieux logiciel de montage : un gros ordinateur beige, son écran bombé et sa fente à papier"""
    p = vide(x, y, 0, rz=rz); be = matiere('beige', '#cfc3a6', .46, bosse=(320, .10)); fo = matiere('beige2', '#b3a88c', .5, bosse=(320, .10)); no = matiere('noir', '#17181b', .35, vernis=.4); O = []
    def d(l, pr, h, r, b, X, Y, Z, m, rx=0): o = arrondi(l, pr, h, r, b, m, 6); o.location = (X, Y, Z); o.rotation_euler.x = R(rx); O.append(o); return o
    d(3.9, 3.3, .85, .16, .07, 0, .15, 0, fo); d(3.72, 1.1, 3.05, .22, .10, 0, -.85, .92, be); d(3.2, 2.4, 2.6, .5, .30, 0, .75, 1.12, fo)   # le socle, la face, l'arrière
    d(3.08, 2.34, .10, .26, .05, 0, -1.38, 2.62, fo, 90); d(2.86, 2.12, .10, .22, .04, 0, -1.41, 2.62, no, 90)
    e = panneau(2.62, 1.93, None, .16); ecran_suivi('visage', e, None, 1.0); e.location = (0, -1.53, 2.62); O.append(e)
    for i in range(9): d(.05, .10, .42, .02, .008, -1.45 + .13 * i, -1.43, 1.05, no)
    d(1.55, .06, .11, .04, .01, .85, -1.44, 1.20, no); d(.20, .10, .20, .06, .03, 1.52, -1.45, .50, matiere('bouton', '#e2333f', .3, vernis=.5)); pass
    et = arrondi(2.75, .46, .03, .05, .008, matiere('etiquette', '#f7f4ec', .7)); et.rotation_euler = (R(90), 0, 0); et.location = (-.40, -1.495, .43); O.append(et); t = mot('LOGICIEL DE MONTAGE', 'Oswald', .004, 0, .275, 1.05); t.data.materials.clear(); t.data.materials.append(matiere('encre', '#1b2a6b', .7)); t.rotation_euler = (R(90), 0, 0); t.location = (-.40, -1.55, .425); O.append(t); attacher(O, p); return p
def valise(x, y, rz=0):
    """sa petite valise rouge, bouclée"""
    p = vide(x, y, 0, rz=rz); r = matiere('cuir', '#a3212c', .42, vernis=.25, bosse=(220, .16)); n = matiere('sangle', '#2a1518', .5); c = matiere('laiton', '#d9b56a', .22, metal=1); O = []
    def d(l, pr, h, ra, b, X, Y, Z, m, rx=0): o = arrondi(l, pr, h, ra, b, m, 6); o.location = (X, Y, Z); o.rotation_euler.x = R(rx); O.append(o); return o
    d(2.9, .95, 1.95, .28, .16, 0, 0, .04, r)
    for X in (-.85, .85): d(.26, 1.0, 2.0, .05, .02, X, 0, .02, n); d(.20, .10, .26, .04, .02, X, -.52, 1.25, c)
    for X in (-1.32, 1.32):
        for Z in (.12, 1.72): d(.30, 1.0, .30, .10, .05, X, 0, Z, n)
    h = brut(tore(.36, .065), n); h.rotation_euler.x = R(90); h.scale = (1, .8, 1); h.location = (0, 0, 2.02); O.append(h); ti = arrondi(.62, .38, .02, .06, .006, matiere('carton', '#f3e3bd', .8)); ti.rotation_euler = (R(90), R(14), 0); ti.location = (.35, -.53, 1.62); O.append(ti); attacher(O, p); return p
def quai(regard=112, force=1.0):
    """le bord du quai mouillé ; derrière, la vraie gare photographiée de nuit"""
    lieu('dresden_station_night', regard, 1.1 * force, '4k', 0); m = texture('asphalt_02', '2k', .1, rug=.22, teinte='#59606c', projection='OBJET'); next(x for x in m.node_tree.nodes if x.type == 'MAPPING').inputs['Location'].default_value = (.5, .65, 0);   # les raccords du sol tombent hors de l'image
    s = plan(80, 26, 0, -2.0, 0, m=m); s['miroir'] = 6.0; b = arrondi(80, 1.3, .5, .05, .05, matiere('bord', '#c9ccd2', .3, bosse=(40, .12))); b.location = (0, 11.6, -.44); j = plan(80, .55, 0, 10.2, .012, m=matiere('ligne', '#f3c21b', .35))
    aire(-7, -5, 11, 520 * force, 2.2, '#ffd6a1', (0, 0, 1)); aire(8, 6, 10, 480 * force, 2.5, '#9fc0ff', (0, 0, 1.5)); aire(-3, 9, 7, 260 * force, 2, '#ffcf8f', (0, 0, 2))
def cadrer(c, nom, t): p, v, f, net, o = QP.CAM[nom](t); viser(c, p, v, f, net, o)
def scene(nom, rz=-8, ticket=False):
    quai(); p = vieux(0, 0, rz); valise(3.15, -.2, 14); lu = aire(0, -1.75, 2.6, 26, 2.2, '#8fe6ff', (0, -9, 1.6)); lu.parent = p; c = camera(0, -9, 1.2)
    if ticket: k = panneau(1.34, 7.0, None); k.location = (.85, -1.62, 1.16 - 3.5); k.parent = p; ecran_suivi('ticket', k); k.hide_render = False; k.visible_camera = False; k.visible_shadow = False; k.visible_diffuse = False; k.visible_glossy = False
    return p, c
def simple(nom, **k):
    def fn():
        p, c = scene(nom, **k); return lambda t: cadrer(c, nom, t)
    return fn
def nouveau():
    """le nouveau : fin, lumineux, une rose posée devant lui"""
    quai(); p, m, e = ordinateur(None, 104); im = Image.new('RGB', (480, 300), '#05070f'); d = ImageDraw.Draw(im); [d.ellipse([x - 58, 86, x + 58, 214], fill='#ffc21f') for x in (144, 336)]; f = TMP / 'r.png'; im.save(f); ecran_suivi('portable', e, f, 2.0); p.scale = (1.35, 1.35, 1.35); p.rotation_euler.z = R(6)
    b = arrondi(6.4, 3.8, 2.2, .35, .12, matiere('banc', '#2c3340', .3, metal=.6)); b.location = (0, 0, 0); p.location = (0, .1, 2.2); aire(-3, -6, 6, 240, 2.5, '#ffd9a8', (0, 0, 2.8)); rose(1.15, -1.45, 2.24); c = camera(0, -9, 1.2); return lambda t: cadrer(c, 'nouveau', t)
def rose(x, y, z):
    """une rose rouge couchée"""
    p = vide(x, y, z + .20, rz=28); r = matiere('petale', '#c4142c', .45, sousp=.2); v = matiere('tige', '#2f7a3a', .5); O = []; g = random.Random(3)
    for k in range(26):
        u = k / 26; n = 9; V, F_ = [], []; ra, ha = .06 + .30 * u, .34 - .10 * u
        for i in range(n + 1):
            for j in range(7): a = (i / n - .5) * (1.5 - .4 * u); h = j / 6; rr = ra * (.55 + .55 * h ** .7) + (.10 * u * max(0, h - .75) * 4); V.append((rr * math.cos(a), rr * math.sin(a), h * ha - .05 * abs(i / n - .5) * h))
        for i in range(n):
            for j in range(6): q = i * 7 + j; F_.append([q, q + 7, q + 8, q + 1])
        me = bpy.data.meshes.new('petale'); me.from_pydata(V, [], F_); [setattr(q, 'use_smooth', True) for q in me.polygons]; o = objet('petale', me, r); o.rotation_euler = (0, R(90), 0); w = vide(0, 0, 0); o.parent = w; o.rotation_euler = (0, 0, k * 2.4 + g.uniform(-.2, .2)); w.rotation_euler = (0, R(-90), 0); O.append(w)
    t = brut(cylindre(.035, 2.3, .005, 16), v); t.rotation_euler.y = R(90); t.location = (1.12, 0, 0); O.append(t)
    for X, s in ((.8, 1), (1.4, -1)): f = brut(boule(.22, 24), v); f.scale = (1, .45, .06); f.location = (X, s * .22, .02); f.rotation_euler.z = s * .9; O.append(f)
    attacher(O, p); return p
PRISES = {'fini': simple('fini'), 'pages': simple('pages'), 'ticket': simple('ticket', rz=-4, ticket=True), 'choc': simple('choc', rz=2), 'adieu': simple('adieu', rz=-6), 'nouveau': nouveau, 'rancune': simple('rancune', rz=-16)}
PRISES = {n: (f, D_[n], QP.images(n)) for n, f in PRISES.items()}
if __name__ == '__main__': lancer(PRISES, detoure=True)
