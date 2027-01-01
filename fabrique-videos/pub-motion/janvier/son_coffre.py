"""Le son du « Coffre » : musique de bande-annonce (152 temps par minute), dont l'explosion tombe quand la porte s'ouvre. Verrous, métal, tiroirs, lingot : aucun bruit de vent."""
import os, pathlib, sys; ICI = pathlib.Path(__file__).resolve().parent; sys.path[:0] = [str(ICI.parent / x) for x in ('v5', 'v2', 'v4', 'v6')]
import numpy as np, son, son_montre
from son import S, lire, pose
from bruit import *
from son_montre import tic, metal, verre, lame, cran
T = 60 / 152.; b_ = lambda n: n * T; M0, PH0 = 203, .02; NB = 52; son.FIN = NB * T; son.N = int(son.FIN * S); D = 'j2'; dd = dict
son.PH = [(D, 'Derrière cette', .04, .80), (D, 'il y a un secret', b_(2.6), .60), (D, 'Celui des', b_(5.1), 2.05), (D, 'sans jamais', b_(10.6), 1.25), (D, 'Leur secret', b_(14), .6), (D, 'Elles publient', b_(16), .6), (D, 'encore', b_(17.5), 1.0), (D, 'Clap fabrique', b_(20.3), 1.25),
    (D, "il trouve l'idée", b_(24), .7), (D, 'il écrit', b_(26), .65), (D, 'il parle', b_(28), .65), (D, 'il monte', b_(30), .65), (D, 'En janvier', b_(33.5), .5), (D, 'il est à moins', b_(35.4), 1.25, dd(k=1.05)), (D, 'Et le trente', b_(40.9), .76), (D, 'la porte se', b_(42.9), 1.0)]
un = lambda y: np.atleast_2d(y)[0]
def verrou(s=0): y = np.zeros(int(.5 * S)); a = un(coup(.34, 150, 46, 1.1, s)); c = un(metal(310, .45, s, 12)); y[:len(a)] += a; y[:len(c)] += c[:len(y)] * .7; return y
def musique():
    x = lire(os.environ['MUSIQUE']); b = np.zeros((2, son.N), np.float32); pose(b, x[:, max(0, int((PH0 + M0 * T - .004) * S)):int((PH0 + (M0 + NB) * T) * S)].copy(), 0, 1.0, .003, .02); t = np.arange(son.N) / S
    for a, z, g in ((4.5, 5, .9), (36.4, 37, .9), (45.6, 46, .85)): b *= 1 - g * np.clip(np.minimum((t - b_(a)) / .02, (b_(z) - t) / .010), 0, 1).astype(np.float32)
    q = int(b_(48) * S); b[:, q:] *= np.linspace(1, 0, son.N - q) ** 1.3; return b * .84
def bruits():
    b = np.zeros((2, son.N), np.float32); j = lambda y, n, v=1.0, pan=0.0: pose(b, np.array(y if np.ndim(y) == 2 else (y, y), np.float32), n * T, v * .5, .0005, .02, pan); p_ = lambda k: .6 * float(np.sin(2.1 * k))
    [j(tic(2000 + 120 * (k % 3), k), .25 * k, .5, p_(k)) for k in range(1, 7)]; [j(verrou(k), 1.6 + .36 * k, 1.1, p_(k)) for k in range(6)]; j(grosse(.9, 3), 5, 1.7); j(metal(140, 1.2, 5, 4), 5, .8)
    [j(metal(660 + 110 * (k * 3 % 5), .3, k, 14), 8 + .5 * k, .20, p_(k)) for k in range(10)]; [j(cran(k, 900 + 90 * k), 16 + .5 * k, .6, p_(k)) for k in range(8)]
    for k, n in enumerate((24, 26, 28, 30)): j(verrou(20 + k), n, 1.2); j(metal(1175 + 196 * k, .35, k, 12), n, .5)
    j(clap(3), 33, 1.6); j(coup(.24, 190, 52, 1., 4), 33, 1.); j(grosse(.9, 7), 37, 1.9); j(metal(196, 1.3, 7, 4), 37, 1.); [j(tintement((2093, 2637, 3136), .05, .5), 37.3 + k, .3, p_(k)) for k in range(3)]; j(gong((523, 659, 784, 1047), .05, 1.1), 37.1, .5)
    j(metal(110, 1.0, 9, 5), 41, .3); [j(tic(1800, 40 + k), 41.5 + .5 * k, .22, p_(k)) for k in range(8)]; j(grosse(1.0, 11), 46, 1.9); j(verrou(50), 46, 1.5); [j(verrou(60 + k), 46.5 + .33 * k, .7, p_(k)) for k in range(3)]; j(gong((392, 523, 659, 784), .05, 1.1), 47.5, .55); return b
son.musique, son.bruits = musique, bruits
if __name__ == '__main__': son.faire()
