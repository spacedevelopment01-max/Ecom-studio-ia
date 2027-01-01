"""Le son du « Train » : électro swing (140 temps par minute), qui monte d'un cran quand on embarque. Carillon de gare, roues sur les rails, poinçon, tableau à volets : aucun bruit de vent."""
import os, pathlib, sys; ICI = pathlib.Path(__file__).resolve().parent; sys.path[:0] = [str(ICI.parent / x) for x in ('v5', 'v2', 'v4', 'v6')]
import numpy as np, son, son_montre
from son import S, lire, pose
from bruit import *
from son_montre import tic, metal, verre, lame, cran
T = 60 / 140.; b_ = lambda n: n * T; M0, PH0 = 118, .24; NB = 47; son.FIN = NB * T; son.N = int(son.FIN * S); D = 'j3'; dd = dict
son.PH = [(D, 'Certaines chaînes', .04, 1.95), (D, 'Et toi', b_(5.2), .34), (D, 'tu es encore', b_(6.1), 1.05), (D, 'À bord', b_(10), .34), (D, "c'est Clap qui", b_(11.1), 1.30), (D, 'Tu choisis', b_(15.6), .85), (D, 'Il écrit', b_(19), .7), (D, 'il fait la voix', b_(22), .6), (D, 'il monte', b_(25), .85),
    (D, 'En janvier', b_(28.3), .5), (D, 'le billet est', b_(29.7), 1.55, dd(k=1.08)), (D, 'Le train part', b_(34.2), 1.5, dd(k=1.0, g=1.25)), (D, 'Et il te reste', b_(38.8), 1.2)]
un = lambda y: np.atleast_2d(y)[0]
def rail(s=0): y = np.zeros(int(.24 * S)); a = un(coup(.12, 210, 80, .8, s)); i = int(.085 * S); y[:len(a)] += a; y[i:i + len(a)] += a * .7; return y
def volet(s=0): return carton(s, .035)
def musique():
    x = lire(os.environ['MUSIQUE']); b = np.zeros((2, son.N), np.float32); pose(b, x[:, max(0, int((PH0 + M0 * T - .004) * S)):int((PH0 + (M0 + NB) * T) * S)].copy(), 0, 1.0, .003, .02); t = np.arange(son.N) / S
    for a, z, g in ((9.5, 10, .9), (30.4, 31, .9), (34, 37.2, .5)): b *= 1 - g * np.clip(np.minimum((t - b_(a)) / .02, (b_(z) - t) / .010), 0, 1).astype(np.float32)
    q = int(b_(43) * S); b[:, q:] *= np.linspace(1, 0, son.N - q) ** 1.3; return b * .84
def bruits():
    b = np.zeros((2, son.N), np.float32); j = lambda y, n, v=1.0, pan=0.0: pose(b, np.array(y if np.ndim(y) == 2 else (y, y), np.float32), n * T, v * .5, .0005, .02, pan); p_ = lambda k: .6 * float(np.sin(2.1 * k))
    j(gong((523, 659, 784, 1047), .10, .8), .05, .8); [j(rail(k), .5 * k, .55, p_(k)) for k in range(1, 12)]; j(coup(.3, 170, 50, 1., 2), 6, 1.); j(metal(440, .5, 3, 9), 6, .4)
    j(klaxon((392, 494), .30), 9.5, .9); j(grosse(.9, 3), 10, 1.6); j(clap(2), 10, 1.5); [j(rail(20 + k), 10.5 + .5 * k, .34, p_(k)) for k in range(36)]
    for k, n in enumerate((16, 19, 22, 25)): j(coup(.24, 190, 52, 1., k), n, 1.1); j(metal(784 + 131 * k, .35, k, 12), n, .5); j(tintement((1568, 2093), .05, .4), n + .1, .35)
    j(carton(5, .06), 28.4, 1.); j(cran(4, 1400), 31, 1.9); j(grosse(.8, 7), 31, 1.5); j(tintement((1568, 2093, 2637, 3136), .05, .6), 31.2, .5)
    for li, (n, d) in enumerate(((6, 0), (2, .55), (7, .95))): [j(volet(90 + 10 * li + i + 3 * k), 34 + (.05 + d + .045 * i + .085 * k) / T, (.30, .16, .10)[li], p_(i)) for i in range(n) for k in range(4)]
    j(metal(988, .5, 9, 9), 38.2, .5); j(grosse(.8, 9), 39, 1.2); j(gong((523, 659, 784, 1047), .10, .9), 41.5, .7); j(clap(8), 43, 1.); return b
son.musique, son.bruits = musique, bruits
if __name__ == '__main__': son.faire()
