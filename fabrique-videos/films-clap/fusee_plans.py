"""Film 5, « Le décollage » : ta vidéo part comme une fusée. Où est la caméra, et quand."""
import math, os
from multiplan_c import cles, lisse, sortie, borne
from temps_film import Montage
T = Montage(os.path.join(os.environ['VOIX'], 'dix-f-fusee'), [.60, .15, .18, .18, .30, .45, .45, .30], 1.4, [(4, 'Quatre', .35), (4, 'Trois', .15), (4, 'Deux', .25), (4, 'Un', .35), (5, 'Ta', 1.3)])
_c = [T(4, m) - .06 for m in ('Cinq', 'Quatre', 'Trois', 'Deux', 'Un')]
D = T.coupes([('pas', 0), ('console', T(1) - .10), ('ecran', T(2) - .10), ('choix', T(3) - .10), *[(f'c{5 - i}', x) for i, x in enumerate(_c)], ('feu', T(5) - .22), ('vol', T(5, 'Ta') - .55), ('espace', T(6) - .12), ('base', T(7) - .12)]); G = T.G
PRETS = [T(1, m, k) - G['console'] for m, k in (('prête', 0), ('prêt', 0), ('prête', 1), ('prêt', 1))]; NOMS = ("L'IDÉE", 'LE TEXTE', 'LA VOIX', 'LE MONTAGE')
APPUIS = [T(3, 'thème') - G['choix'], T(3, 'style') - G['choix']]; DEPART = .14   # l'allumage, dans la prise « feu »
def altitude(t): q = max(0, t - DEPART - .22); return 7.5 * q ** 1.9
def u(t, n): return t / D[n]
def pas(t): k = sortie(u(t, 'pas'), 2); return (-6.4 + 3.2 * k, -18.5 + 5.6 * k, 1.3 + .8 * k), (.8, 0, 4.9 - .5 * k), 32, 18 - 5 * k, 4
def console(t): k = cles(t, [(0, 0), (PRETS[0] + .1, .03), (PRETS[1], .30), (PRETS[2], .64), (PRETS[3], .97), (D['console'], 1)]); return (1.9 - .9 * k, -9.4 + 1.6 * k, 4.6 - 3.0 * k), (.05, 0, 3.55 - 2.5 * k), 45, 9.0 - 1.4 * k, 3.4
def ecran(t): k = lisse(u(t, 'ecran')); return (-2.4 + 2.2 * k, -8.6 + 1.7 * k, 2.5 - .1 * k), (0, 0, 1.75), 45, 8.4 - 1.6 * k, 2.2
def choix(t): k = lisse(u(t, 'choix')); return (-2.6 + 3.2 * k, -8.8 + .5 * k, 4.9 - .3 * k), (.0, 0, .85), 45, 9.4 - .6 * k, 3
def c5(t): k = u(t, 'c5'); return (-.8 + .3 * k, -11 + .9 * k, 3.6), (0, 0, 3.7), 45, 10.6 - .9 * k, 3
def c4(t): k = u(t, 'c4'); return (-2.9 + .4 * k, -7.0, 1.3 + .1 * k), (.1, 0, 3.9), 32, 7.6, 3
def c3(t): k = u(t, 'c3'); return (2.7 - .3 * k, -7.2, 7.4 - .4 * k), (.1, 0, 3.6), 35, 8.2, 3
def c2(t): k = u(t, 'c2'); return (-1.5 + .3 * k, -5.6, 1.7), (.0, 0, 1.9 + .3 * k), 32, 5.4, 2.6
def c1(t): k = u(t, 'c1'); return (0, -8.4 + 1.8 * k, 3.6), (0, 0, 3.62), 50, 8.1 - 1.8 * k, 3
def feu(t): k = u(t, 'feu'); z = altitude(t); return (-3.2, -15.5, 1.1), (.2, 0, 4.6 + .42 * z), 30, 15, 4
def vol(t): k = lisse(u(t, 'vol')); return (-3.0 + 1.0 * k, -10.2 + 1.2 * k, 1.4 + 1.0 * k), (0, 0, 3.0), 35, 10.4 - 1.2 * k, 4
def espace(t): k = lisse(u(t, 'espace')); return (-1.4 + 1.5 * k, -15.5 + 2.6 * k, 3.6), (0, 0, 3.9), 40, 15 - 2.6 * k, 5
def base(t): k = lisse(u(t, 'base') * .95); return (1.2 - 1.0 * k, -8.6 + 1.2 * k, 2.7 - .1 * k), (.10, 0, 1.95), 42, 7.0 - 1.1 * k, 2.4
CAM = {n: globals()[n] for n in D}
def images(n):
    N = int(round(D[n] * 30)) + 6
    if n == 'console': return sorted(set(range(0, N + 10, 10)) | {i for x in PRETS for i in range(int(x * 30) - 1, int(x * 30) + 6, 2)})
    if n == 'choix': return sorted(set(range(0, N + 9, 9)) | {i for x in APPUIS for i in range(max(0, int(x * 30) - 6), int(x * 30) + 8, 3)})
    if n == 'feu': return range(0, N + 5, 5)
    return range(0, N + 10, {'vol': 8}.get(n, 10))
