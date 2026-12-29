"""Film 9, « Le musée des vidéos d'autrefois » : ce qui a disparu depuis Clap. Où est la caméra, et quand."""
import os
from multiplan_c import cles, lisse, sortie, borne
from temps_film import Montage
T = Montage(os.path.join(os.environ['VOIX'], 'dix-f-musee'), [.45, .22, .25, .25, .32, .35, .40], 1.7, [(3, 'Le', .15), (4, "L'idée", .28), (6, "l'excuse", .25)])
D = T.coupes([('entree', 0), ('ordi', T(1) - .12), ('page', T(2) - .12), ('micro', T(3) - .12), ('clap', T(4) - .14), ('cadres', T(4, "L'idée") - .16), ('paie', T(5) - .14), ('excuse', T(6) - .14)]); G = T.G
VUS = [T(4, m) - G['cadres'] - .04 for m in ("L'idée", 'texte', 'voix', 'montage')]; ARRIVE = .30; MONTRE = T(6, "l'excuse") - G['excuse'] - .10
def heure(t): w = t * t * 1.4 + t * 1.2; return w * .5 + 1, w * 2.6   # les deux aiguilles, posées à l'assemblage
def u(t, n): return t / D[n]
def entree(t): k = sortie(u(t, 'entree'), 1.6); return (.0, -17 + 6.5 * k, 2.3 + .7 * k), (0, 0, 4.4 + .1 * k), 34, 21 - 6.5 * k, 5
def ordi(t): k = lisse(u(t, 'ordi')); return (-2.6 + 2.0 * k, -9.2 + 1.3 * k, 4.1), (.0, 0, 2.0), 42, 9.2 - 1.3 * k, 3.4
def page(t): k = lisse(u(t, 'page')); return (1.9 - 1.5 * k, -9.6 + 1.7 * k, 3.9), (.55 - .15 * k, 0, 4.55), 42, 11.0 - 1.7 * k, 4
def micro(t): k = lisse(u(t, 'micro')); return (-1.7 + 1.2 * k, -10.2 + 2.6 * k, 2.8 + .7 * k), (0, 0, 3.0), 42, 10.2 - 2.6 * k, 3.4
def clap(t): k = sortie(u(t, 'clap'), 2); return (1.3 - 1.0 * k, -10.4 + 2.2 * k, 3.0 + .3 * k), (0, 0, 2.35), 42, 10.4 - 2.2 * k, 3
def cadres(t): k = lisse(u(t, 'cadres')); return (-1.4 + 2.6 * k, -9.9 + .6 * k, 4.4), (0, 0, 4.35), 38, 10.6 - .6 * k, 5
def paie(t): k = lisse(u(t, 'paie')); return (-1.2 + .9 * k, -8.2 + .5 * k, 3.4), (0, 0, 2.35), 42, 8.2 - .5 * k, 3
def excuse(t): k = lisse(u(t, 'excuse')); return (1.5 - 1.3 * k, -9.6 + 2.5 * k, 3.4 + .2 * k), (0, 0, 2.4), 42, 9.7 - 2.5 * k, 3.6
CAM = {n: globals()[n] for n in D}
def images(n):
    N = int(round(D[n] * 30)) + 6
    if n == 'cadres': return sorted(set(range(0, N + 10, 10)) | {max(0, int(x * 30) + q) for x in VUS for q in (0, 3, 6)})
    if n == 'clap': return sorted(set(range(0, 24, 3)) | set(range(24, N + 8, 8)))
    if n == 'excuse': m = int(MONTRE * 30); return sorted(set(range(0, N + 8, 8)) | set(range(m - 2, m + 30, 4)))
    return range(0, N + 8, 8)
