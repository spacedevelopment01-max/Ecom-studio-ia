"""Film 9, « Le musée » : marbre, laiton et vitrines ; les vieilles pièces, puis Clap sur son socle, et l'excuse sous sa cloche de verre."""
from objets import *
from personnages import coul, marbre
import musee_plans as UP
def cadrer(c, n, t): p, v, f, net, o = UP.CAM[n](t); viser(c, p, v, f, net, o)
BL = lambda: marbre('marbre', '#f4f2ec', '#c4bfb4', .14, .55); OR = lambda: ma('or')
def verre():
    if 'vitre' not in M: m = matiere('vitre', '#f4fbff', .01, transmission=1.0); m.node_tree.nodes['Principled BSDF'].inputs['IOR'].default_value = 1.03; M['vitre'] = m
    return M['vitre']
def salle(mur='#1d3b5c', fond=4.2, haut=11, cote=9.5, force=1.0):
    """la salle : le damier de marbre, le mur peint, sa plinthe et sa corniche"""
    ambiance('old_hall', .10 * force, 0, '2k'); s = plan(60, 60, 0, 0, 0, m=marbre('damier', '#f3f1ea', '#cbc6ba', .08, 30, '#1a2244')); s['miroir'] = 5.0; m = matiere('mur', mur, .8, bosse=(3, .10)); plan(60, 24, 0, fond, 12, 90, m=m); [plan(40, 24, s_ * cote, -10, 12, 90, 0, 90, m=m) for s_ in (-1, 1)]
    bloc(60, .22, .62, 0, fond - .11, 0, BL(), .03, .04); bloc(60, .50, .55, 0, fond - .25, haut, BL(), .05, .06); bloc(60, .08, .10, 0, fond - .05, 1.5, OR(), .02, .02); g = aire(0, -12, 9, 1500 * force, 7, '#d7e2ff', (0, 0, 3)); g.visible_glossy = False; aire(0, -3, 10.6, 700 * force, 6, '#fff0d8', (0, fond, 4))
def socle(l=2.6, h=1.9, x=0, y=0, p=None): p = p or l; return groupe([bloc(l + .35, p + .35, .22, 0, 0, 0, BL(), .05, .04), bloc(l, p, h - .42, 0, 0, .22, BL(), .06, .04), bloc(l + .28, p + .28, .20, 0, 0, h - .20, BL(), .05, .04)], x, y, 0)
def plaque(L_, x, y, z, l=2.2, h=.70, t=.26):
    """l'étiquette de laiton, gravée"""
    O = [bloc(l + .12, .05, h + .12, 0, .02, -h / 2 - .06, OR(), .06, .02), bloc(l, .06, h, 0, 0, -h / 2, 'blanc', .04, .02)]; n = len(L_)
    for i, s in enumerate(L_): O.append(ecrit(s, t * 1.22 if i == 0 else t * .92, 'encre', 0, -.035, (h * .22 if n > 1 else 0) - i * h * .44, ep=.004, biseau=0))
    return groupe(O, x, y, z)
def vitrine(l, p, h, z): v = arrondi(l, p, h, .04, .02, verre(), 3); v.location = (0, 0, z); v.visible_shadow = False; O = [v] + [bloc(l + .06, .07, .07, 0, s * p / 2, z + h - .03, OR(), .02, .01) for s in (-1, 1)] + [bloc(.07, p + .06, .07, s * l / 2, 0, z + h - .03, OR(), .02, .01) for s in (-1, 1)] + [bloc(.07, .07, h, a * l / 2, b * p / 2, z, OR(), .02, .01) for a in (-1, 1) for b in (-1, 1)]; return O
def cordon(P, z=1.75):
    """des poteaux de laiton et leur cordon rouge satiné"""
    ro = matiere('satinr', '#c4152a', .32, sousp=.05, bosse=(30, .3)) if 'satinr' not in M else M['satinr']; M['satinr'] = ro
    for x, y in P: tournee([(0, 0), (.42, 0), (.42, .06), (.30, .12), (.09, .18), (.075, .3), (.075, z - .22), (.12, z - .18), (.12, z - .08), (.08, z - .05), (.15, z + .06), (.12, z + .19), (0, z + .25)], OR(), 40).location = (x, y, 0)
    for (a, b), (c, d) in zip(P, P[1:]): fil([(a + (c - a) * k, b + (d - b) * k, z - .12 - .62 * math.sin(math.pi * k)) for k in (0, .2, .5, .8, 1)], .075, ro)
def spot(x, y, z, vers, w=1500, c='#ffe6bd', a=26): return projecteur(x, y, z, vers, w, c, a, .45, .15)
def colonne(x, y, h=10.5):
    P = [(0, 0), (1.0, 0), (1.0, .35), (.90, .42), (.94, .58), (.78, .74), (.70, .95), (.62, h - 1.0), (.72, h - .85), (.66, h - .72), (.92, h - .40), (.92, h), (0, h)]; o = tournee(P, BL(), 96)
    for v in o.data.vertices:
        if .9 < v.co.z < h - .95: a = math.atan2(v.co.y, v.co.x); k = 1 - .055 * abs(math.sin(a * 10)); v.co.x *= k; v.co.y *= k
    o.location = (x, y, 0); return o
def entree():
    """la grande galerie, et le nom du musée au-dessus de la porte"""
    salle(fond=5.0, haut=11.6, cote=8.4)
    for y in (-15, -10.5, -6, -1.5): [colonne(s * 4.5, y) for s in (-1, 1)]
    for t, s, z, m in (('MUSÉE', 2.75, 7.35, 'jaune'), ('DES VIDÉOS', 1.36, 5.20, 'blanc'), ("D'AUTREFOIS", 1.36, 3.62, 'jaune')): o = ecrit(t, s, m, police='Lilita', ep=.26, biseau=.05); o.location = (0, 4.2, z)
    cordon([(-2.3, -.9), (0, -1.3), (2.3, -.9)], 1.35); spot(0, -7, 10.8, (0, 4.6, 5.6), 7000, a=60)
    for y in (-15, -10.5, -6, -1.5): [spot(s * 3.0, y - 1.2, .3, (s * 4.6, y, 8), 420, '#ffcf90', 60) for s in (-1, 1)]
    c = camera(0, -20, 2); return lambda t: cadrer(c, 'entree', t)
def bobine(e=1.0):
    """la vieille bobine de film, en bronze"""
    import personnages as E
    p = vide(); O = []; T_ = [(.88 * math.cos(a), .88 * math.sin(a), .34) for a in [math.pi / 2 + 2 * math.pi * k / 5 for k in range(5)]]
    for y in (-.30, .30): d = E.troue(1.5, .09, T_, OR()); d.rotation_euler = (R(90), 0, 0); d.location = (0, y, 1.55); O.append(d)
    O += [tube(1.15, .52, 0, 0, 1.55, 'noir', rx=90, c=72)]; attacher(O, p); p.scale = (e,) * 3; return p
def ordi():
    """première pièce : le logiciel de montage, avec ses tasses de café"""
    import quai as Q
    salle('#22466b'); socle(4.6, 1.75, 0, 0, 3.4); v = Q.vieux(0, .1); v.location.z = 1.77; v.scale = (.80,) * 3; attacher(vitrine(4.3, 3.1, 3.9, 1.76), vide()); plaque(['LOGICIEL DE MONTAGE', 'ÉPOQUE : AVANT CLAP'], 0, -2.0, .92, 3.4, .86, .34); t = matiere('tasse', '#f3f4f7', .2, vernis=.7)
    for i, (x, y, z) in enumerate(((1.72, -1.05, 0), (1.72, -1.05, .34), (1.68, -1.05, .68), (-1.74, -1.10, 0), (-1.70, -1.10, .34))): q = groupe([tournee([(0, .03), (.17, .03), (.20, .0), (.22, .05), (.25, .36), (.225, .36), (.20, .08), (0, .07)], t, 40), (lambda o: (setattr(o, 'rotation_euler', (R(90), 0, 0)), setattr(o, 'location', (.29, 0, .19)), o)[2])(brut(tore(.10, .025), t))], x, y, 1.78 + z, rz=40 * i, ry=4 * math.sin(i * 3))
    cordon([(-4.2, -2.9), (-2.35, -3.5), (2.35, -3.5), (4.2, -2.9)], 1.25); spot(-2.4, -5.5, 10, (0, 0, 3.4), 2600); spot(3.2, -5, 9, (0, 0, 3.2), 1100, '#bcd2ff'); c = camera(0, -11, 4); return lambda t: cadrer(c, 'ordi', t)
def cadre(l, h, x, y, z, prof=.22):
    """un grand cadre doré, à moulures"""
    O = []
    for e, w, d in ((0, .34, .16), (.10, .16, .30), (-.10, .10, .24)):
        a, b = l / 2 + .20 + e, h / 2 + .20 + e; O += [bloc(2 * a + w, d, w, 0, -d / 2, s * b - w / 2, OR(), .04, .05) for s in (-1, 1)] + [bloc(w, d, 2 * b + w, s * a, -d / 2, -b - w / 2, OR(), .04, .05) for s in (-1, 1)]
    return groupe(O, x, y, z)
def page():
    """la page blanche, encadrée comme un chef-d'œuvre, et l'horloge qui s'emballe"""
    salle('#8d1f30', 1.6, 9.8); f = feuille(3.1, 4.1, vierge=True); f.location = (0, 1.45, 3.05); cadre(3.1, 4.1, 0, 1.52, 5.10); plaque(['LA PAGE BLANCHE', 'ARTISTE : TOUT LE MONDE'], 0, 1.42, 2.02, 3.1, .92, .34); cordon([(-3.0, -.9), (0, -1.4), (3.0, -.9)], 1.35)
    h = groupe([tube(.86, .16, 0, 0, 0, OR(), rx=90, c=72, b=.05), tube(.74, .18, 0, -.01, 0, 'blanc', rx=90, c=72), *[bloc(.045, .03, .13, .60 * math.sin(i * math.pi / 6), -.11, .60 * math.cos(i * math.pi / 6) - .065, 'noir', .01, .003) for i in (0, 3, 6, 9)]], 3.35, 1.45, 7.1); g, k = vide(0, -.13, 0), vide(0, -.15, 0); bloc(.06, .02, .36, 0, 0, 0, 'noir', .02, .005).parent = g; bloc(.045, .02, .54, 0, 0, 0, 'rouge', .02, .005).parent = k; g.parent = k.parent = h
    spot(0, -6, 10, (0, 1.5, 5.0), 2600, '#fff0d6', 30); spot(3.4, -4, 9.6, (3.35, 1.5, 7.1), 300, a=22); c = camera(0, -13, 3)
    def a(t): cadrer(c, 'page', t); w = t * t * 1.4 + t * 1.2; k.rotation_euler.y = w * 2.6; g.rotation_euler.y = w * .5 + 1
    return a
def micro():
    """le micro, protégé comme un diamant"""
    salle('#241a45', force=.45); socle(2.3, 2.0); m = voix(.92); m.location = (0, 0, 2.0); plaque(['LE MICRO', 'NE MORD PAS'], 0, -1.30, 1.15, 1.95, .80, .34); cordon([(-3.4, -2.6), (-1.2, -3.2), (1.2, -3.2), (3.4, -2.6)], 1.35); ra = M.setdefault('laser', emission('laser', '#ff2338', 5)); r = random.Random(4)
    for i in range(5): z = 1.1 + .95 * i; q = r.uniform(-1.1, 1.1); o = barre((-9, -1.75 + .5 * (i % 3), z + q), (9, -1.5 + .7 * ((i + 1) % 3), z - q), .016, ra); o.visible_shadow = False
    spot(.6, -5, 10.4, (0, 0, 3.2), 2600, '#fff0d6', 20); aire(-7, -5, 4, 160, 3, '#7a5cff', (0, 0, 3)); aire(7, -5, 4, 110, 3, '#ff3b5c', (0, 0, 3)); c = camera(0, -12, 3); return lambda t: cadrer(c, 'micro', t)
def sacre(n):
    """la pièce maîtresse : Clap sur son socle, sous la lumière"""
    salle('#1d3b5c'); socle(3.8, 1.9, 0, 0, 3.0); plaque(['CLAP'], 0, -1.80, 1.05, 1.7, .74, .54); p, ch = portable(100); p.location = (0, .05, 1.92); [colonne(s * 5.0, 1.8) for s in (-1, 1)]; cordon([(-3.4, -2.4), (-1.3, -3.0), (1.3, -3.0), (3.4, -2.4)], 1.35); s1 = spot(-3.2, -6, 10.4, (0, 0, 3.0), 2400, '#ffe3b0', 28); s2 = spot(3.4, -6, 10.4, (0, 0, 3.0), 1500, '#ffe3b0', 28); s3 = spot(0, 1.0, 11, (0, 3.9, 4.5), 1100, '#ffc56b', 60); return p, (s1, s2, s3)
def clap():
    p, S_ = sacre('clap'); c = camera(0, -12, 3)
    def a(t): cadrer(c, 'clap', t); k = max(0, min(1, t / UP.ARRIVE)); r = max(0, t - UP.ARRIVE); p.location.z = 1.92 + 6.5 * (1 - k * k) + .42 * abs(math.sin(min(r / .42, 1) * math.pi)) * (r < .42) + .12 * abs(math.sin(min(max(0, r - .42) / .22, 1) * math.pi)) * (r < .64); p.rotation_euler.z = R(16 * (1 - k))
    return a
def paie(): p, S_ = sacre('paie'); c = camera(0, -9, 3); return lambda t: cadrer(c, 'paie', t)
def cadres():
    """quatre cadres, et chaque métier qui sort du sien"""
    salle('#0f5a52', 1.6, 10.2); S_ = []; to = matiere('toile', '#f3e6c4', .8, bosse=(60, .2))
    for i, ((x, z), f, e, dz) in enumerate(zip(((-1.85, 6.55), (1.85, 6.55), (-1.85, 2.75), (1.85, 2.75)), (lambda: idee(1.2), lambda: feuille(1.25, 1.62, 'IL ÉTAIT UNE FOIS'), lambda: voix(.66), lambda: montage()[0]), (1.85, 1.25, None, 1.35), (-1.12, -1.0, -1.10, -.95))): bloc(2.3, .06, 2.7, x, 1.52, z - 1.35, to, .02, .01); cadre(2.3, 2.7, x, 1.50, z); o = f(); e and setattr(o, 'scale', (e,) * 3); S_.append((o, Vector((x, 1.0, z + dz)), spot(x * .8, -5.5, 10 if z > 4 else 8, (x, 1.4, z), 0, '#ffe6bd', 17)))
    c = camera(0, -13, 4)
    def a(t):
        cadrer(c, 'cadres', t)
        for i, ((o, q, l), x) in enumerate(zip(S_, UP.VUS)): k = ressort((t - x) / .45, 7, 5.5) if t > x else 0; o.location = q + Vector((0, 1.9 - 3.3 * k, 0)); o.rotation_euler = (0, 0, R(26 * (1 - k) + (8 if i % 2 == 0 else -8))); l.data.energy = 1500 * min(1, max(0, (t - x + .06) / .08)) + 90
    return a
def excuse():
    """la pièce la plus rare, sous sa cloche de verre"""
    salle('#241a45', force=.6); tournee([(0, 0), (1.75, 0), (1.75, .22), (1.55, .30), (1.42, .42), (1.42, 1.55), (1.58, 1.68), (1.75, 1.76), (1.75, 1.95), (0, 1.95)], BL(), 96); co = bloc(1.9, 1.5, .42, 0, 0, 1.96, matiere('satinv', '#7a1fd0', .35, sousp=.05, bosse=(260, .1)), .30, .18); g = vide(0, 0, 3.62); L_ = [ecrit(t, s, 'jaune', 0, 0, z, 'Lilita', .18, .035) for t, s, z in (("J'AI PAS", .78, .48), ('LE TEMPS', .71, -.32))]; attacher(L_, g)
    cl = tournee([(1.52, 0), (1.52, 1.9), (1.44, 2.35), (1.22, 2.76), (.86, 3.05), (.42, 3.20), (0, 3.24), (0, 3.20), (.40, 3.16), (.83, 3.01), (1.18, 2.73), (1.40, 2.33), (1.48, 1.9), (1.48, 0)], verre(), 96); cl.location.z = 1.96; cl.visible_shadow = False; bo = rond(.17, 0, 0, 5.36, OR(), 32); an = brut(tore(1.52, .05), OR()); an.location.z = 1.98; plaque(["L'EXCUSE", 'PIÈCE UNIQUE'], 0, -1.48, 1.02, 1.9, .82, .36); cordon([(-3.4, -2.6), (-1.2, -3.3), (1.2, -3.3), (3.4, -2.6)], 1.35)
    s = spot(-.8, -5.5, 10.6, (0, 0, 3.4), 500, '#ffe6bd', 20); s2 = spot(2.8, -5.5, 10, (0, 0, 3.4), 200, '#ffe6bd', 20); aire(-7, -4, 5, 150, 3, '#6f7dff', (0, 0, 3.4)); aire(7, -4, 5, 130, 3, '#c060ff', (0, 0, 3.4)); spot(0, 1.0, 10.8, (0, 4.1, 4.5), 700, '#9d7bff', 60); c = camera(0, -12, 3)
    def a(t): cadrer(c, 'excuse', t); k = min(1, max(0, (t - UP.MONTRE) / .10)); s.data.energy = 260 + 3000 * k; s2.data.energy = 90 + 1500 * k; r = t - UP.MONTRE; g.rotation_euler.z = R(50 * (1 - lisse_(r / .9)) + 7 * math.sin(max(0, r) * 1.4)); g.location.z = 3.62 + .06 * math.sin(t * 2.2)
    return a
PRISES = {n: (globals()[n], UP.D[n], UP.images(n)) for n in UP.D}
if __name__ == '__main__': lancer(PRISES, detoure=True)
