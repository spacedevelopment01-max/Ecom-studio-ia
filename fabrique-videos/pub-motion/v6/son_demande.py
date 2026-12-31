"""Le son de « La demande » : « Spy Running Theme » (OpenGameArt, licence CC0), 170 temps par minute. Du métal, du verre, des lames : aucun bruit de vent."""
import os, pathlib, sys; ICI = pathlib.Path(__file__).resolve().parent; sys.path[:0] = [str(ICI.parent / 'v5'), str(ICI.parent / 'v2'), str(ICI.parent / 'v4')]
import numpy as np, son, son_montre
from son import S, lire, pose
from bruit import *
from son_montre import tic, metal, verre, lame, cran
T = 60 / 170; b_ = lambda n: n * T; TM, T0 = 60 / 170, .21; son.FIN = 84 * T; son.N = int(son.FIN * S); D = 'w12'
son.PH = [(D, 'Veux-tu ne', .16, 2.02), (D, 'Tu choisis juste', b_(9) + .10, 2.05, dict(plus=1)), (D, 'Clap écrit', b_(17) + .03, .74), (D, 'Clap parle', b_(20) + .03, .80), (D, 'Clap dessine', b_(23) + .03, 1.0), (D, 'Clap monte', b_(26) + .03, .90), (D, 'Ta vidéo est', b_(31) + .02, 1.80, dict(plus=1)), (D, 'Drôle', b_(41) + .14, .60), (D, 'Mystérieuse', b_(46) + .10, .76), (D, 'Effrayante', b_(51) + .10, .66), (D, 'Tu dis oui', b_(56.8), 1.40), (D, 'Tu paies', b_(62.7), 1.10), (D, 'Alors', b_(76.4), .90, dict(plus=1))]
def cristal(f=2093, d=1.1, s=0): return metal(f, d, s, 5) * .8 + metal(f * 1.5, d, s + 1, 7) * .4
def musique():
    x = lire(os.environ['MUSIQUE']); b = np.zeros((2, son.N), np.float32); pose(b, x[:, int((T0 + 48 * TM - .004) * S):int((T0 + 132 * TM) * S)].copy(), 0, 1.0, .003, .02); t = np.arange(son.N) / S
    for a, z, g in ((8.45, 9, .9), (16.4, 17, .92), (29.5, 30, .8), (40.3, 41, .92), (45.6, 46, .75), (50.6, 51, .75), (63.3, 64, .92), (69.5, 70, .85)): b *= 1 - g * np.clip(np.minimum((t - b_(a)) / .02, (b_(z) - t) / .010), 0, 1).astype(np.float32)
    q = int(b_(80) * S); b[:, q:] *= np.linspace(1, 0, son.N - q) ** 1.3; return b * .86
def bruits():
    b = np.zeros((2, son.N), np.float32); j = lambda y, n, v=1.0, pan=0.0: pose(b, np.array(y if np.ndim(y) == 2 else (y, y), np.float32), n * T, v * .5, .0005, .02, pan)
    coupe = lambda n, v=1., s=0: (j(coup(.34, 180, 42, 1.1, s), n, 1.3 * v), j(metal(620, .7, s, 6), n, .6 * v))
    # la boîte s'ouvre, pétale après pétale ; la bague monte ; on plonge dans la pierre
    j(coup(.4, 150, 40, 1., 1), 0, 1.3); [j(cran(k, 1300 + 120 * k), .10 + .26 * k, 1.0, .6 * (-1) ** k) for k in range(8)]; j(cristal(1568, 1.4, 2), 2.4, .8); [j(cristal(2093 + 300 * (k * 5 % 7), .6, k), 3 + .9 * k, .32, .5 * (-1) ** k) for k in range(6)]; j(verre(1.0, 6) * .5, 8.9, .7)
    # la serrure : la bague du thème, puis celle du style ; chacune ralentit et s'enclenche
    j(coup(.3, 170, 50, .9, 2), 9, 1.1)
    for a, z, f, p in ((9.05, 11.6, 1900, -.3), (11.25, 14.2, 2300, .3)):
        for k in range(22): j(cran(k, f), a + (z - a) * (k / 22) ** 1.9, .50, p)
    j(coup(.3, 200, 46, 1.2, 3), 11.7, 1.6); j(metal(520, .6, 3, 8), 11.7, 1.0); j(coup(.3, 210, 44, 1.2, 4), 14.3, 1.7); j(metal(660, .8, 4, 6), 14.3, 1.1)
    # la taille : une lame à chaque coupe, un grand choc à chaque verbe, les éclats qui tintent
    for s, (n, nb) in enumerate(((17, 5), (20, 8), (23, 5), (26, 5))):
        coupe(n + .1, 1.1, s); j(verre(.8, 10 + s) * .6, n + .12, .8)
        for i in range(nb): j(lame(10 * s + i), n + .12 + 1.5 * i / nb, .95, -.5 + 1. * (i % 3) / 2); j(metal(2300 + 330 * ((i * 3 + s) % 7), .5, i, 10), n + .3 + 1.5 * i / nb, .30, .6 * (-1) ** i)
    [j(pop(260 + 40 * k, .12), 20 + .3 * k, .7, .4 * (-1) ** k) for k in range(7)]; [j(tic(2300 + 90 * k, k), 17.3 + .16 * k, .45, .5 * (-1) ** k) for k in range(12)]
    # le diamant fini : une note par facette qui s'allume
    j(grosse(.9, 3), 30, 1.5); j(cristal(1175, 1.6, 3), 30, .9); j(gong((784, 988, 1175, 1568), .05, 1.0), 31, .75)
    for k, f in enumerate((784, 880, 988, 1175, 1319, 1568, 1760, 1976)): j(cristal(f, .8, k), 32.2 + .5 * k, .75, .5 * math_sin(k)); j(cran(k, 1700), 32.2 + .5 * k, .5)
    # la salle de miroirs : trois chocs, trois couleurs
    for n, f in ((41, 392), (46, 294), (51, 220)): j(grosse(.9, int(n)), n, 1.6); j(verre(1.1, int(n)) * .5, n, .8); j(metal(f, 1.1, 4, 4), n, .8); [j(tic(2600 - 200 * (k % 3), k), n + 1 + .5 * k, .4, .5 * (-1) ** k) for k in range(7)]
    # l'alliance se retourne et se pose : un seul paiement
    j(coup(.4, 160, 42, 1., 6), 56, 1.3); [j(cran(k, 1100 + 60 * k), 56.1 + .22 * k, .5, .5 * (-1) ** k) for k in range(8)]; [j(cran(k, 900 + 90 * k), 62.4 + .19 * k, .75, -.4 + .1 * k) for k in range(8)]
    j(coup(.6, 130, 32, 1.4, 11), 64, 2.0); j(metal(330, 1.3, 12, 3.4), 64, 1.2); j(cristal(1568, 1.2, 5), 64.05, .9); [j(metal(2600 + 420 * (k * 3 % 8), .6, k, 9), 64.2 + .3 * k, .28, .6 * (-1) ** k) for k in range(9)]
    # le coffret se rouvre, les quatre lettres se posent, la question reste
    j(coup(.4, 150, 40, 1., 1), 70, 1.3); [j(cran(k, 1300 + 120 * k), 70.05 + .16 * k, .7, .6 * (-1) ** k) for k in range(8)]
    for k in range(4): j(coup(.26, 200 + 15 * k, 48, 1.1, k), 71.9 + .5 * k, 1.35); j(metal(587 + 100 * k, .7, k, 7), 71.9 + .5 * k, .7)
    j(cristal(2093, 1.6, 9), 74, .9); j(gong((1046, 1319, 1568, 2093), .07, 1.2), 76, .7); [j(cristal(1568 + 390 * (k * 2 % 5), .7, k), 77 + .9 * k, .26, .5 * (-1) ** k) for k in range(6)]; j(cristal(1046, 1.8, 4), 81.6, .8); return b * 1.1
math_sin = lambda k: float(np.sin(1.7 * k))
son.musique, son.bruits = musique, bruits
if __name__ == '__main__': son.faire()
