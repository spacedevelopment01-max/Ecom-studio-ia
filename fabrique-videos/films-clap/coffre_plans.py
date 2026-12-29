"""Film 2, « Le coffre » : où est la caméra, et quand."""
import math, os
from multiplan_c import cles, lisse, sortie, borne
from temps_film import Montage
SERRURES = [("L'IDÉE", -2.55, 2.35), ('LE TEXTE', 2.55, 2.35), ('LA VOIX', -2.55, -1.75), ('LE MONTAGE', 2.55, -1.75)]
T = Montage(os.path.join(os.environ['VOIX'], 'dix-f-coffre'), [.45, .15, .15, .15, .20, .25, .25, .30], 1.7)
_s = [T(2, m) - .08 for m in ('Trouver', 'Écrire', 'Faire', 'Et')]; _c = [T(5, 'clic', k) - .06 for k in range(3)] + [T(5, 'clac') - .06]
D = T.coupes([('entree', 0), ('note', T(1) - .10), ('serrures', T(2) - .10), *[(f's{i}', x) for i, x in enumerate(_s)], ('horloge', T(3) - .10), ('equipe', T(4) - .10), *[(f'c{i}', x) for i, x in enumerate(_c)], ('ouverture', T(6) - .12), ('salon', T(7) - .10)]); G = T.G
DG = {f'gros{i}': D[f's{i}'] + D[f'c{i}'] for i in range(4)}
def u(t, n): return t / (D.get(n) or DG[n])
def cadran(i, t): return 215 * sortie((t - D[f's{i}'] - .03) / .22, 4) if t > D[f's{i}'] else 0
def volant(t): return -620 * lisse(t / 1.05)
def porte(t): return 104 * lisse((t - .80) / 1.75)
# t -> (position, vers, focale, mise au point, ouverture)
def entree(t): k = lisse(u(t, 'entree') * .95); return (-6.5 + 6.0 * k, -21 + 5.6 * k, -3.6 + 4.4 * k), (0, 0, 1.6 + .5 * k), 35, 20 - 5 * k, 2.8
def note(t): k = lisse(u(t, 'note')); return (-1.7 + 1.5 * k, -9.4 + 2.3 * k, 1.3 - .7 * k), (.12, -2.2, .02), 50, 7.0 - 2.2 * k, 2.8
def serrures(t): k = lisse(u(t, 'serrures')); return (3.4 - 2.4 * k, -13.4 + .8 * k, -1.8 + 1.2 * k), (0, -.6, .1), 35, 12.4, 4
def gros(i):
    _, x, z = SERRURES[i]
    def f(t): k = u(t, f'gros{i}'); s = 1 if x > 0 else -1; return (x + s * (1.5 - .9 * k), -7.0 + 1.0 * k, z + .9 - .35 * k), (x, -.7, z - .22), 50, 6.3 - 1.0 * k, 4
    return f
def horloge(t): k = u(t, 'horloge'); return (1.6 - 1.5 * k, -11.2 + 1.6 * k, -1.2 + 1.0 * k), (0, 0, 0), 50, 11 - 1.5 * k, 5
def equipe(t): k = lisse(u(t, 'equipe')); return (-2.6 + 2.4 * k, -20.2 + 1.7 * k, .2 - .7 * k), (.05, -10.2, -1.15 - .1 * k), 42, 8.8 - 1.4 * k, 2.2
def ouverture(t): k = lisse(u(t, 'ouverture') * .96); return (2.2 - 1.1 * k, -18.5 + 6.5 * k, .3 + .2 * k), (.5, 0, .3 - .3 * k), 35, 18 - 2 * k, 4
def salon(t): k = lisse(u(t, 'salon')); return (-2.9 + 1.9 * k, 4.4 + 1.0 * k, -1.0 + .1 * k), (.55, 13.2, -.75), 40, 8.9 - 1.0 * k, 2.4
CAM = {'entree': entree, 'note': note, 'serrures': serrures, **{f'gros{i}': gros(i) for i in range(4)}, 'horloge': horloge, 'equipe': equipe, 'ouverture': ouverture, 'salon': salon}
def images(n):
    d = D.get(n) or DG[n]; N = int(round(d * 30)) + 6
    if n.startswith('gros'): a = int(round(D['s' + n[-1]] * 30)); return sorted(set(range(0, a, 12)) | set(range(a, a + 11, 3)) | set(range(a + 11, N + 11, 11)))
    if n == 'ouverture': return list(range(0, 84, 6)) + list(range(84, N + 10, 10))
    return range(0, N + 10, 10)
