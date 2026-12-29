"""Film 4, « L'usine » : minuscule, cachée sous les touches de ton ordi. Où est la caméra, et quand."""
import math, os
from multiplan_c import cles, lisse, sortie, borne
from temps_film import Montage
T = Montage(os.path.join(os.environ['VOIX'], 'dix-f-usine'), [.35, .18, .18, .18, .18, .30, .30, .30], 1.7)
D = T.coupes([('clavier', 0), ('hall', T(0, 'Minuscule') - .12), ('idees', T(1) - .10), ('texte', T(2) - .10), ('voix', T(3) - .10), ('monte', T(4) - .10), ('sortie', T(5) - .10), ('vide', T(6) - .10), ('fin', T(7) - .10)]); G = T.G
TACS = [T(2, 'tac', k) - T.G['texte'] for k in range(3)]; GARDE = T(1, 'garde') - T.G['idees']; HOP = T(5, 'hop') - T.G['sortie']; PERS = T(6, 'Personne') - T.G['vide']
def u(t, n): return t / D[n]
def clavier(t): k = lisse(u(t, 'clavier') * .98); k2 = k ** 1.5; return (.62 - .50 * k, -2.55 + 1.85 * k, 1.55 - 1.02 * k2), (.03 - .02 * k, -.10 + .13 * k, .10), 45, 2.8 - 1.9 * k2, 5.6
def hall(t): k = sortie(u(t, 'hall'), 3); return (5.6 - 1.6 * k, -21.5 + 4.6 * k, 11.5 - 5.2 * k), (0, 1.0, 4.4 - .7 * k), 30, 19 - 4 * k, 5
def idees(t): k = lisse(u(t, 'idees')); return (2.9 - 1.7 * k, -9.4 + .7 * k, 4.1 - .3 * k), (.35 - .25 * k, 0, 3.25), 38, 9.2 - .7 * k, 2.6
def texte(t): k = u(t, 'texte'); return (-3.0 + 1.5 * k, -7.9 + .4 * k, 5.5 - .5 * k), (.05, .2, 2.5), 40, 7.9 - .5 * k, 2.8
def voix(t): k = lisse(u(t, 'voix')); return (3.4 - 1.5 * k, -10.2 + 1.5 * k, 2.6 + .3 * k), (-.15, 0, 3.3), 38, 9.6 - 1.4 * k, 2.6
def monte(t): k = u(t, 'monte'); return (-3.0 + 3.2 * k, -9.3, 3.5 - .2 * k), (-.9 + 1.7 * k, 0, 2.85), 38, 9.0, 2.6
def sortie_(t): k = lisse(u(t, 'sortie') * 1.1); return (1.7 - 1.5 * k, -9.9 + .9 * k, 2.4 + 1.2 * k), (0, 0, 3.7), 38, 9.6 - 1.0 * k, 2.8
def vide(t): k = lisse(u(t, 'vide')); return (-1.6 + 1.3 * k, -13.2 + 3.7 * k, 3.7 - .2 * k), (.15, 0, 3.7), 40, 12.6 - 3.7 * k, 2.8
def fin(t): k = lisse(u(t, 'fin') * 1.05); return (.9 - .9 * k, -3.6 - 3.0 * k, 1.1 + .75 * k), (0, .25 + .2 * k, .62 + .33 * k), 42, 3.9 + 3.0 * k, 5.6
CAM = {n: globals()[n if n != 'sortie' else 'sortie_'] for n in D}
def images(n):
    N = int(round(D[n] * 30)) + 6; P = {'hall': 8, 'voix': 4, 'monte': 6, 'idees': 7}.get(n, 10)
    if n == 'texte': return sorted({i for i in range(0, N + 8, 8)} | {i for x in TACS for i in range(max(0, int(x * 30) - 4), int(x * 30) + 6, 2)})
    if n == 'sortie': return sorted(set(range(0, N + 8, 8)) | set(range(max(0, int(HOP * 30) - 1), int(HOP * 30) + 16, 2)) | set(range(int(HOP * 30) + 16, min(N, int(HOP * 30) + 34), 4)))
    return range(0, N + P, P)
