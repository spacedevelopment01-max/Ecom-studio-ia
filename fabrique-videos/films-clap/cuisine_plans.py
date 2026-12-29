"""Film 10, « En cuisine ! » : la vidéo se prépare comme un plat. Où est la caméra, et quand."""
import os
from multiplan_c import cles, lisse, sortie, borne
from temps_film import Montage
T = Montage(os.path.join(os.environ['VOIX'], 'dix-f-cuisine'), [.40, .28, .42, .30, .85, .34, .45], 1.8, [(0, 'Une', .12), (1, 'un', .22), (3, 'et', .22), (6, "t'as", .18)])
TAC = [T(2, 'tac', k) for k in range(3)]
D = T.coupes([('passe', 0), ('fraiche', T(1) - .12), ('releve', T(1, 'un') - .10), ('coupe', T(2) - .12), ('pincee', T(3) - .12), ('pret', T(3, 'et') - .10), ('chef', T(4) - .14), ('addition', T(5) - .14), ('vaisselle', T(6) - .14)]); G = T.G
TICKET = .10; COUPS = [x - G['coupe'] for x in TAC]; LEVE = .10; MONTRE = T(4, 'Clap') - G['chef'] - .05
def u(t, n): return t / D[n]
def passe(t): k = lisse(u(t, 'passe')); return (-1.6 + 1.4 * k, -10.6 + 3.6 * k, 2.6 + .4 * k), (0, 0, 2.75 + .25 * k), 40, 11.8 - 3.6 * k, 2.8
def fraiche(t): k = sortie(u(t, 'fraiche'), 1.6); return (1.5 - 1.1 * k, -8.0 + 1.1 * k, 3.7 - .5 * k), (0, 0, 1.0), 45, 8.2 - 1.1 * k, 2.6
def releve(t): k = sortie(u(t, 'releve'), 1.6); return (-1.7 + 1.2 * k, -8.6 + 1.0 * k, 3.0), (0, 0, 1.75), 45, 8.6 - 1.0 * k, 2.8
def coupe(t): k = lisse(u(t, 'coupe')); return (-3.6 + 1.3 * k, -5.7 + .3 * k, 5.4 - .3 * k), (.05, .15, .15), 45, 8.2 - .5 * k, 3.4
def pincee(t): k = lisse(u(t, 'pincee')); return (1.6 - 1.0 * k, -8.6 + .9 * k, 3.7 - .2 * k), (0.1, 0, 2.05), 45, 8.8 - .9 * k, 3
def pret(t): k = sortie(u(t, 'pret'), 1.8); return (0, -9.9 + 1.7 * k, 2.9), (0, 0, 2.1), 45, 9.8 - 1.7 * k, 2.8
def chef(t): k = lisse(u(t, 'chef')); return (-1.6 + 2.1 * k, -9.5 + .9 * k, 2.6 + .2 * k), (0, 0, 2.2), 42, 9.2 - .9 * k, 3
def addition(t): k = lisse(u(t, 'addition')); return (1.2 - .8 * k, -7.9 + .5 * k, 3.2), (0, 0, 1.85), 45, 8.7 - .5 * k, 3
def vaisselle(t): k = lisse(u(t, 'vaisselle')); return (-1.7 + 1.5 * k, -11.2 + 1.0 * k, 3.3), (0, 0, 2.55), 42, 11.0 - 1.0 * k, 3.4
CAM = {n: globals()[n] for n in D}
def images(n):
    N = int(round(D[n] * 30)) + 6
    if n == 'coupe': return sorted(set(range(0, N + 6, 6)) | {max(0, int(round(x * 30)) + q) for x in COUPS for q in range(-9, 6)})
    if n == 'pret': return sorted(set(range(0, 24)) | set(range(24, N + 8, 8)))
    if n == 'passe': return sorted(set(range(0, 22)) | set(range(24, N + 8, 8)))   # la chute du ticket : chaque image
    if n == 'chef': return range(0, N + 1)   # tout saute : chaque image est calculée
    if n == 'pincee': return range(0, N + 2, 2)
    if n in ('fraiche', 'releve'): return sorted(set(range(0, 17 if n == 'fraiche' else 1)) | set(range(0, N + 4, 4)))   # la chute de l'ampoule : chaque image
    return range(0, N + 8, 8)
