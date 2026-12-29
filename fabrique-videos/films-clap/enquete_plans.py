"""Film 7, « L'enquête » : qui a éteint ta chaîne ? Où est la caméra, et quand."""
import os
from multiplan_c import cles, lisse, sortie, borne
from temps_film import Montage
T = Montage(os.path.join(os.environ['VOIX'], 'dix-f-enquete'), [.75, .25, .28, .28, .32, .35, .45], 1.7, [(3, 'la', .12), (4, "L'idée", .30), (6, 'tu', .55)])
D = T.coupes([('scene', 0), ('rang', T(1) - .12), ('s1', T(1, 'le') - .12), ('s2', T(2) - .12), ('s3', T(3) - .12), ('resolu', T(4) - .14), ('preuves', T(4, "L'idée") - .16), ('paie', T(5) - .14), ('libre', T(6) - .14)]); G = T.G
VUS = [T(4, m) - G['preuves'] - .04 for m in ("L'idée", 'texte', 'voix', 'montage')]; PAR = T(4, 'par') - G['resolu']; OUVRE = T(6, 'tu') - G['libre'] - .45
def u(t, n): return t / D[n]
def scene(t): k = sortie(u(t, 'scene'), 2); return (-1.9 + 1.5 * k, -6.4 + 1.3 * k, 8.3 - 1.2 * k), (.05, .55 - .15 * k, 0), 40, 10.4 - 1.6 * k, 4
def rang(t): k = lisse(u(t, 'rang')); return (0, -14.6 + 1.2 * k, 2.6), (-.15, 0, 2.75), 40, 13.6 - 1.2 * k, 5
def gros(n, x, z, c): return lambda t: (lambda k: ((x + c * (1 - k), -9.6 + 1.0 * k, z - .3), (x, 0, z), 45, 9.4 - 1.0 * k, 3.4))(lisse(u(t, n) * .9 + .05))
s1, s2, s3 = gros('s1', -3.85, 2.15, -1.3), gros('s2', 0, 2.75, 1.2), gros('s3', 3.85, 2.35, 1.2)
def resolu(t): k = lisse(u(t, 'resolu')); return (-1.9 + 1.6 * k, -7.9 + 1.1 * k, 2.6 - .3 * k), (.05, 0, 1.70), 40, 7.8 - 1.0 * k, 3
def preuves(t): k = lisse(u(t, 'preuves')); return (-.9 + 1.7 * k, -8.2 + .4 * k, 4.3 - .2 * k), (0, .55, 1.75), 42, 8.6 - .4 * k, 4.5
def paie(t): k = lisse(u(t, 'paie')); return (1.4 - 1.1 * k, -8.0 + .5 * k, 2.2), (.0, 0, 2.35), 42, 7.9 - .5 * k, 2.4
REGARD = 252
def lentille(t): k = lisse((t - .05) / max(.3, PAR - .25)); return (-1.0 + 1.13 * k + 1.75 * lisse((t - PAR + .1) / .4), -1.35, 1.66 + .10 * float(__import__('math').sin(k * 6)))   # où est la loupe
def libre(t): k = lisse(max(0, t - OUVRE - .1) / max(.3, D['libre'] - OUVRE - .1)); return (0, -10.5 + 4.6 * k, 3.6), (0, 0, 3.75 + .2 * k), 32, 10.5 + 6 * k, 5
CAM = {n: globals()[n] for n in D}
def images(n):
    N = int(round(D[n] * 30)) + 6
    if n in ('s1', 's2', 's3'): return range(0, N + 5, 5)
    if n == 'preuves': return sorted(set(range(0, N + 10, 10)) | {max(0, int(x * 30) + q) for x in VUS for q in (0, 3)})
    if n == 'libre': o = int(OUVRE * 30); return sorted(set(range(0, o, 10)) | set(range(o, o + 24, 3)) | set(range(o + 24, N + 8, 8)))
    if n in ('resolu', 'paie'): return range(0, N + 6, 6)
    return range(0, N + 10, 10)
