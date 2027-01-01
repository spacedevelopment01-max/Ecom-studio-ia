"""Le son du « Parfum » : une disco (110 temps par minute, jouée un peu plus vite : 123). Clap, cristal qu'on pose, gouttes, carillon : aucun bruit de vent, pas même un « pschitt »."""
import os, pathlib, sys; ICI = pathlib.Path(__file__).resolve().parent; sys.path[:0] = [str(ICI.parent / x) for x in ('v5', 'v2', 'v4', 'v6')]
import numpy as np, son, son_montre
from son import S, lire, pose
from bruit import *
from son_montre import tic, metal, verre, lame, cran
VT = 1.12; T = 60 / (110. * VT); b_ = lambda n: n * T; M0, PH0 = 120, .54 / VT; NB = 39; son.FIN = NB * T; son.N = int(son.FIN * S); D = 'j4'; dd = dict
son.PH = [(D, 'Tu sens', .03, .52), (D, "C'est l'odeur", b_(2), 1.65), (D, 'Certaines chaînes', b_(6.05), 1.30), (D, 'Leur ingrédient', b_(9.1), .6), (D, 'Des vidéos', b_(11), .5), (D, 'sans montrer', b_(12.4), 1.1), (D, 'Clap les crée', b_(15.1), 1.48),
    (D, "l'idée", b_(19.05), .5), (D, 'la voix', b_(21.05), .5), (D, 'les images', b_(23.05), .5), (D, 'En janvier', b_(25.1), .55), (D, 'moins quarante', b_(27), .98, dd(k=1.04)), (D, 'Clap.', b_(31.05), .4), (D, "L'essence", b_(32.4), 1.05)]
un = lambda y: np.atleast_2d(y)[0]
def cristal(f=1400, s=0, d=.8): t = np.arange(int(d * S)) / S; return sum(np.sin(2 * np.pi * f * r * t + s) * a * np.exp(-t * q) for r, a, q in ((1, .6, 7), (2.32, .35, 10), (3.9, .22, 15), (5.6, .10, 22))) * np.minimum(1, t / .0012)
def goutte(s=0): t = np.arange(int(.11 * S)) / S; f = 620 + 90 * (s * 3 % 5); return np.sin(2 * np.pi * (f * t + 2600 * t * t)) * np.exp(-t * 42) * np.minimum(1, t / .002)
def musique():
    x = lire(os.environ['MUSIQUE'], f'atempo={VT}'); b = np.zeros((2, son.N), np.float32); pose(b, x[:, max(0, int((PH0 + M0 * T - .004) * S)):int((PH0 + (M0 + NB) * T) * S)].copy(), 0, 1.0, .003, .02); t = np.arange(son.N) / S
    for a, z, g in ((24.5, 25, .9), (30.5, 31, .9)): b *= 1 - g * np.clip(np.minimum((t - b_(a)) / .02, (b_(z) - t) / .010), 0, 1).astype(np.float32)
    q = int(b_(35.5) * S); b[:, q:] *= np.linspace(1, 0, son.N - q) ** 1.3; return b * 1.0
def bruits():
    b = np.zeros((2, son.N), np.float32); j = lambda y, n, v=1.0, pan=0.0: pose(b, np.array(y if np.ndim(y) == 2 else (y, y), np.float32), n * T, v * .5, .0005, .02, pan); p_ = lambda k: .6 * float(np.sin(2.1 * k))
    for k, n in enumerate((1, 3, 25, 31)): j(clap(k), n, 1.6); j(coup(.24, 190, 52, 1., k), n, 1.); [j(cristal(2100 + 260 * (i * 3 % 7), i, .5), n + .12 + .13 * i, .16, p_(i)) for i in range(8)]
    j(grosse(.8, 3), 6, 1.2); [j(cristal(900 + 120 * k, k), 6 + .25 * k, .5, p_(k)) for k in range(8)]; [j(goutte(k), 9.3 + .36 * k, .55, p_(k)) for k in range(15)]
    j(cran(3, 1200), 15, 1.); j(tintement((1568, 2093, 2637), .05, .5), 15.3, .5)
    for k, n in enumerate((19, 21, 23)): j(coup(.24, 190, 52, 1., k), n, 1.1); j(cristal(784 + 196 * k, k, 1.), n, .9); [j(cristal(2300 + 200 * i, i, .4), n + .2 + .14 * i, .14, p_(i)) for i in range(5)]
    j(grosse(.9, 7), 27, 1.6); j(gong((1047, 1319, 1568, 2093), .05, 1.1), 27, .6); [j(cristal(1900 + 230 * (i * 3 % 7), i, .5), 27.3 + .25 * i, .18, p_(i)) for i in range(10)]; j(gong((784, 988, 1175, 1568), .06, 1.1), 33.6, .55); return b
son.musique, son.bruits = musique, bruits
if __name__ == '__main__': son.faire()
