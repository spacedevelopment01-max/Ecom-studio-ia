"""Film 6, « La résolution » : cette année, promis, je poste ! Où est la caméra, et quand."""
import os
from multiplan_c import cles, lisse, sortie, borne
from temps_film import Montage
T = Montage(os.path.join(os.environ['VOIX'], 'dix-f-annee'), [.55, .30, .22, .25, .35, 1.05, .40], 1.9, [(1, 'Et', .25), (2, 'Ta', .12)])
D = T.coupes([('promis', 0), ('b26', T(1) - .12), ('b25', T(1, 'Et') - .10), ('glace', T(2) - .12), ('clap', T(3) - .12), ('cadeaux', T(4) - .16), ('brise', T(5) - .98), ('feux', T(6) - .14)]); G = T.G
OUVRE = [T(4, m) - G['cadeaux'] - .05 for m in ('idée', 'texte', 'voix', 'montage')]; CASSE = .42; MOT = T(3, 'Clap') - G['clap']; GELE = T(2, 'congelée') - G['glace']
def u(t, n): return t / D[n]
def promis(t): k = sortie(u(t, 'promis'), 2); return (-.9 + .9 * k, -7.2 + 1.3 * k, 1.5 + .3 * k), (0, 0, 2.95 - .2 * k), 35, 7.2 - 1.3 * k, 3.4
def b26(t): k = lisse(u(t, 'b26') * .9 + .05); return (-1.7 + 1.9 * k, -6.6, 1.7), (-.35 + .3 * k, 0, 2.7), 35, 6.6, 3.4
def b25(t): k = lisse(u(t, 'b25') * .9 + .05); return (1.5 - 1.6 * k, -6.1 + .5 * k, 1.5), (.2 - .15 * k, 0, 2.35), 35, 6.1 - .4 * k, 3.2
def glace(t): k = u(t, 'glace'); s = sortie((t - GELE) / .22) if t > GELE else 0; return (.9 - .5 * k, -9.0 + .8 * k + 1.3 * s, 2.5), (0, 0, 2.55 - .10 * s), 42, 8.5 - .8 * k - 1.3 * s, 3.6
def clap(t): k = lisse(u(t, 'clap')); return (-1.5 + 1.5 * k, -8.2 + 1.5 * k, 2.2 - .2 * k), (0, 0, 1.45), 45, 8.0 - 1.5 * k, 2.6
def cadeaux(t): k = sortie(u(t, 'cadeaux'), 2); return (-.9 + 1.0 * k, -11.6 + 1.3 * k, 4.6 - .4 * k), (0, .8, 2.05), 42, 11.6 - 1.2 * k, 4.2
def brise(t): k = sortie(max(0, t - CASSE) / (D['brise'] - CASSE), 2); a = 1 if t < CASSE else 0; return (.35 - .35 * k, -8.6 - .9 * k + .5 * u(t, 'brise') * (1 - k), 2.6), (0, 0, 3.0), 42, 8.4 + .9 * k, 3.6
def feux(t): k = lisse(u(t, 'feux') * .95); return (0, -10.4 + 1.1 * k, 1.7 + .2 * k), (0, 0, 4.0), 32, 9.9 - 1.1 * k, 5
CAM = {n: globals()[n] for n in D}
def images(n):
    N = int(round(D[n] * 30)) + 6
    if n == 'cadeaux': return sorted(set(range(0, N + 8, 8)) | {i for x in OUVRE for i in range(int(x * 30) - 1, int(x * 30) + 9, 2)})
    if n == 'brise': c = int(round(CASSE * 30)); return sorted({0, 6, c - 1} | set(range(c, c + 26, 2)) | set(range(c + 26, c + 46, 4)) | set(range(c + 46, N + 8, 8)))
    if n == 'clap': return sorted(set(range(0, 18, 3)) | set(range(18, N + 8, 8)))
    if n == 'glace': return range(0, N + 4, 4)
    return range(0, N + 10, 10)
