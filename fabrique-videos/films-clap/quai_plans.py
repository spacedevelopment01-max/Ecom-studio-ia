"""Film 3, « Le quai de gare » : où est la caméra, et quand."""
import math, os
from multiplan_c import cles, lisse, sortie, borne
from temps_film import Montage
T = Montage(os.path.join(os.environ['VOIX'], 'dix-f-quai'), [.80, .30, .20, .30, .30, .30, .15, .35], 1.6)
D = T.coupes([('fini', 0), ('pages', T(1) - .12), ('ticket', T(2) - .10), ('choc', T(3) - .12), ('adieu', T(4) - .12), ('nouveau', T(5) - .10), ('rancune', T(7) - .15)]); G = T.G
def u(t, n): return t / D[n]
def fini(t): k = lisse(u(t, 'fini')); return (-4.2 + 2.0 * k, -16.0 + 5.2 * k, 1.7 + .1 * k), (.9, 0, 2.7), 40, 15.6 - 4.9 * k, 1.6
def pages(t): k = u(t, 'pages'); return (2.4 - .9 * k, -11.6 + .8 * k, 1.5 + .3 * k), (.4, 0, 2.5), 42, 10.4 - .8 * k, 1.4
def ticket(t): k = lisse(u(t, 'ticket')); return (-1.8 + 1.2 * k, -9.6 + .6 * k, 1.5 + .1 * k), (.15, -1.4, 2.0 - .55 * k), 40, 8.0 - .6 * k, 2.2
def choc(t): k = lisse(u(t, 'choc')); return (.25, -8.4 + 2.1 * k, 2.5), (0, -1.5, 2.66), 50, 6.9 - 2.1 * k, 1.8
def adieu(t): k = lisse(u(t, 'adieu')); return (-3.4 + .8 * k, -7.6 - .4 * k, 1.9 + .2 * k), (.1, -1.2, 2.72), 50, 6.9, 1.6
def nouveau(t): k = lisse(u(t, 'nouveau')); return (-3.2 + 3.0 * k, -11.4 + 2.4 * k, 3.3 - .1 * k), (.05, 0, 3.35), 45, 11.6 - 2.6 * k, 1.6
def rancune(t): k = lisse(u(t, 'rancune')); return (-1.2 - .8 * k, -10.8 - 2.6 * k, 1.9 + .5 * k), (.8, 0, 2.6), 42, 9.4 + 2.6 * k, 1.8
CAM = {n: globals()[n] for n in D}
def images(n): return range(0, int(round(D[n] * 30)) + 10, 10)
