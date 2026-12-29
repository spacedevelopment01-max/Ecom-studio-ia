"""Film 1, « L'ordinateur sauvage » : où est la caméra, et quand. Partagé par la 3D (l'ordinateur) et par les couches (les herbes, le ciel)."""
import math, os
from multiplan_c import cles, lisse, sortie, borne
from temps_film import Montage
T = Montage(os.path.join(os.environ['VOIX'], 'dix-f-savane'), [.35, .15, .15, .60, .35, .20, .25], 1.7)
D = T.coupes([('guet', 0), ('faim', T(1) - .10), ('proie', T(2) - .12), ('approche', T(2, 'elle', 2) - .10), ('clac', T(3) - .03), ('ouvre', T(4) - .10), ('fier', T(4, 'le') - .12), ('royal', T(5) - .10), ('calin', T(6) - .12)])
T_IDEE = T(1, 'idée') - T.G['faim']; T_MORD = T(6, 'mord') - T.G['calin']
def u(t, n): return t / D[n]
# chaque prise : t -> (position, vers, focale, mise au point, ouverture)
def guet(t): k = lisse(u(t, 'guet') * .92); return (-1.5 + 1.15 * k, -9.6 + 4.6 * k, .95 + .25 * k), (.05, 0, 1.25), 50, cles(t, [(0, 3.2), (1.2, 6.9), (D['guet'], 5.1)]), 1.3
def faim(t): k = lisse(u(t, 'faim')); return (.75 - .45 * k, -3.9 + .7 * k, 1.30), (.0, 1.0, 1.36), 50, 4.75 - .7 * k, 2.2
def proie(t): k = u(t, 'proie'); return (-.8 + .5 * k, -7.2, 1.9), (0, 0, 2.2), 60, 5.0, 1.0
def approche(t): k = lisse(u(t, 'approche')); return (-5.2 + .8 * k, -3.0 - .3 * k, 1.35), (.05, .05, 1.20), 50, 5.6 - .4 * k, 1.8
def clac(t): return approche(D['approche'])
def ouvre(t): k = lisse(u(t, 'ouvre') * 1.1); return (1.0 - .8 * k, -6.4 + .5 * k, 1.75 + .35 * k), (0, 0, 1.75 + .15 * k), 50, 6.0 - .5 * k, 2.0
def fier(t): k = lisse(u(t, 'fier')); return (.2 + .9 * k, -6.6 + .5 * k, 1.35 + .2 * k), (.85, 0, 1.40), 42, 5.6 - .5 * k, 2.4
def royal(t): k = lisse(u(t, 'royal')); return (-1.4 + 1.6 * k, -15.0 + 2.2 * k, 1.5), (0, 0, 4.2), 52, 14.0, 2.5
def calin(t): k = lisse(u(t, 'calin')); return (.3 - .4 * k, -4.6 + .5 * k, 1.5), (.0, 1.0, 1.30), 50, 5.2 - .4 * k, 2.2
CAM = {'guet': guet, 'faim': faim, 'proie': proie, 'approche': approche, 'clac': clac, 'ouvre': ouvre, 'fier': fier, 'royal': royal, 'calin': calin}
# ---------- le regard : t -> (direction, ouverture des paupières, humeur) ----------
cligne = lambda t, *I: min(1 - .97 * math.exp(-((t - i) / .06) ** 2) for i in I)
def _faim(t): v = lisse((t - T_IDEE) / .16); return (.35 * math.sin(t * 2.1) * (1 - v) + .95 * v, .05 - .55 * v), min(cligne(t, .75, 1.9), 1) * (1 + .06 * v), 'faim'
YEUX = {'guet': lambda t: ((.55 * math.sin(t * 1.3), .1), cligne(t, 2.6), 'guet'), 'faim': _faim, 'proie': lambda t: ((.6 * math.sin(t * 1.9 + .4), -.5 + .15 * math.cos(t * 2.4)), cligne(t, 1.7), 'faim'), 'approche': lambda t: ((-.1, -.2), 1, 'guet'), 'clac': lambda t: ((0, 0), 1, 'guet'),
        'ouvre': lambda t: ((0, .2 - .7 * lisse((t - .9) / .5)), 1, 'content' if t > 1.15 else 'faim'), 'fier': lambda t: ((0, 0), 1, 'content'), 'calin': lambda t: ((0, 0), 1, 'content' if t > .4 else 'guet')}
# ---------- la proie : l'idée, une ampoule qui vole ; t -> (x, y, z, taille, inclinaison) ----------
def p_faim(t): k = (t - T_IDEE - .05) / .7; return (3.0 - 1.95 * sortie(k), -1.2, 2.35 + .12 * math.sin(t * 5), .9, .1) if k > 0 else None
def p_proie(t): return (.45 - .60 * lisse(t / D['proie'] * 1.1) + .30 * math.sin(t * 2.1), -2.2, 2.55 + .35 * math.sin(t * 2.9) + .10 * math.sin(t * 7), 1.18, .22 * math.sin(t * 2.1 + .8))
def p_approche(t): k = lisse(t / D['approche'] * 1.02); return (1.9 * (1 - k) - .15 + .16 * math.sin(t * 3.1) * (1 - k * .6), -.5 - .55 * (1 - k), 2.5 - 1.15 * k + .10 * math.sin(t * 4.4) * (1 - k * .5), 1.0 - .1 * k, .2 * math.sin(t * 2.6))
def p_clac(t): return (-.15, -.5, 1.35 - .9 * borne(t / .085), .9 * (1 - .6 * borne(t / .085)), 0) if t < .075 else None
PROIE = {'faim': p_faim, 'proie': p_proie, 'approche': p_approche, 'clac': p_clac}
