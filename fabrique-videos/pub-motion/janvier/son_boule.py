"""Le son de la « Boule à neige » : une musique à 162 temps par minute, dont la batterie démarre quand on sort de la boule. Boîte à musique, pièces d'or, livre, micro, dalles, réveil : aucun bruit de vent."""
import os, pathlib, sys; ICI = pathlib.Path(__file__).resolve().parent; sys.path[:0] = [str(ICI.parent / x) for x in ('v5', 'v2', 'v4', 'v6')]
import numpy as np, son, son_montre
from son import S, lire, pose
from bruit import *
from son_montre import tic, metal, verre, lame, cran
T = 60 / 162.; b_ = lambda n: n * T; M0, PH0 = 26, .29; NB = 51; son.FIN = NB * T; son.N = int(son.FIN * S); D = 'j5'; dd = dict
son.PH = [(D, 'Tu dors', .03, .44), (D, 'et tes vidéos', b_(1.5), 1.55), (D, "C'est comme", b_(6.05), 2.45), (D, 'Et tu n', b_(13.1), 1.18), (D, 'Clap trouve', b_(17.6), .78), (D, 'fait la voix', b_(21), .52), (D, 'et assemble', b_(23.9), 1.0), (D, 'Tout le mois', b_(28), .88),
    (D, 'il est à moins', b_(31), 1.0, dd(k=1.04)), (D, 'Et demain', b_(36.1), .68), (D, 'une vidéo peut', b_(38.5), 1.50)]
def boite_(f, s=0, d=.7): t = np.arange(int(d * S)) / S; return sum(np.sin(2 * np.pi * f * r * t) * a * np.exp(-t * q) for r, a, q in ((1, .7, 6), (2.0, .25, 9), (5.4, .14, 26))) * np.minimum(1, t / .001)
AIR = (1047, 1319, 1568, 1319, 1760, 1568, 1319, 1047, 1175, 1397, 1760, 2093)
def musique():
    x = lire(os.environ['MUSIQUE']); b = np.zeros((2, son.N), np.float32); pose(b, x[:, max(0, int((PH0 + M0 * T - .004) * S)):int((PH0 + (M0 + NB) * T) * S)].copy(), 0, 1.0, .003, .02); t = np.arange(son.N) / S
    for a, z, g in ((5.5, 6, .9), (30.4, 31, .9), (35.5, 36, .85)): b *= 1 - g * np.clip(np.minimum((t - b_(a)) / .02, (b_(z) - t) / .010), 0, 1).astype(np.float32)
    q = int(b_(46.5) * S); b[:, q:] *= np.linspace(1, 0, son.N - q) ** 1.3; return b * .86
def bruits():
    b = np.zeros((2, son.N), np.float32); j = lambda y, n, v=1.0, pan=0.0: pose(b, np.array(y if np.ndim(y) == 2 else (y, y), np.float32), n * T, v * .5, .0005, .02, pan); p_ = lambda k: .6 * float(np.sin(2.1 * k))
    [j(boite_(AIR[k], k), .5 * k, .5, p_(k)) for k in range(12)]; j(pop(420, .12), 6, 1.1); j(grosse(.8, 3), 6, 1.5); j(coup(.3, 170, 50, 1., 2), 9, 1.2)
    [j(metal(1900 + 260 * (k * 5 % 9), .28, k, 18), 9 + .24 * k, .26, p_(k)) for k in range(28)]
    for k, n in enumerate((18, 21, 24)): j(coup(.24, 190, 52, 1., k), n, 1.2); j(boite_(784 + 196 * k, k, .9), n, .7)
    [j(carton(k, .05), 18 + .2 * k, .7, p_(k)) for k in range(3)]; j(cran(3, 1300), 21.1, 1.); [j(toc(820 + 70 * (k % 5), .06, k), 24.1 + .135 * k, .5, p_(k)) for k in range(15)]; j(tintement((1568, 2093, 2637), .05, .5), 26.2, .5)
    j(grosse(.9, 7), 31, 1.1); j(verre(.9, 3), 31, .3); j(gong((1047, 1319, 1568, 2093), .05, 1.1), 33.4, .5)
    [j(cloche(1760, .10), 38.4 + .22 * k, .5) for k in range(4)]; j(pop(520, .12), 38.6, 1.); [j(boite_(AIR[k + 3], k), 43 + .5 * k, .5, p_(k)) for k in range(9)]; j(grosse(.8, 9), 43, 1.3); return b
son.musique, son.bruits = musique, bruits
if __name__ == '__main__': son.faire()
