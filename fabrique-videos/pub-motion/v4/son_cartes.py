"""Le son du « Tour de cartes » : « Covert Action » (OpenGameArt, licence CC0), jazz d'espion, 176 temps par minute. Aucun bruit de vent."""
import os, pathlib, sys; ICI = pathlib.Path(__file__).resolve().parent; sys.path[:0] = [str(ICI.parent / 'v2'), str(ICI)]
import numpy as np, son
from son import S, lire, pose
from bruit import *
T = 60 / 176; b_ = lambda n: n * T; TM, T0 = .34103, .1377; son.FIN = 76 * T; son.N = int(son.FIN * S)
son.PH = [('w6', 'Choisis une carte', .03, 1.45), ('w6', 'Une seule', b_(6) + .02, .92), ('w6', 'Et retiens', b_(9) + .02, 1.3), ('w6', "C'est bon", b_(16) + .02, .85), ('w6', 'Regarde', b_(19) + .02, 1.0), ('w6', 'Ta carte a', b_(24) + .02, 1.5), ('w6', "Elle n'est", b_(29.4) + .02, 1.15, dict(plus=1)), ('w6', 'Eh bien', b_(33) + .02, 1.62, dict(plus=2)), ('w6', 'Avec Clap', b_(38), 1.5, dict(plus=1)), ('w6', 'Tu choisis un thème', b_(43) + .02, 1.25), ('w6', 'tu choisis un style', b_(47) + .02, 1.25),
	('w6', 'et hop', b_(51) + .02, .95), ('w6', "L'idée", b_(54) + .01, .64), ('w6', 'La voix', b_(56) + .01, .64), ('w6', 'Les images', b_(58) + .01, .64), ('w6', 'La musique', b_(60) + .01, .66), ('w6', 'Et tu le paies', b_(62) + .02, 1.62), ('w6', 'Alors', b_(69), 1.9, dict(plus=2))]
def musique():
	x = lire(os.environ['MUSIQUE']); b = np.zeros((2, son.N), np.float32); m = lambda n0, z: x[:, max(0, int((T0 + n0 * TM - .004) * S)):int((T0 + z * TM) * S)].copy()
	pose(b, m(64, 88), 0, 1.0, .003, .008); pose(b, m(80, 132), b_(24) - .004, 1.0, .003, .008); t = np.arange(son.N) / S
	for a, z, g in ((b_(23.2), b_(24), .92), (b_(37.4), b_(38), .7)): b *= 1 - g * np.clip(np.minimum((t - a) / .03, (z - t) / .02), 0, 1).astype(np.float32)
	q = int(75 * T * S); b[:, q:] *= np.linspace(1, 0, son.N - q); return b * .85
def bruits():
	b = np.zeros((2, son.N), np.float32); j = lambda y, n, v=1.0, pan=0.0: pose(b, y.copy(), n * T, v * .5, .001, .02, pan)
	[j(carton(i, .05), i * .5, .9, .3 * (-1) ** i) for i in range(6)]; j(coup(.2, s=2), 6, .7); [j(toc(1000, .05), n, .5) for n in (9, 10, 11, 12, 13, 14, 15)]; [j(carton(i, .04), 19 + i * .18, .35 + .03 * i, .5 * (-1) ** i) for i in range(22)]; j(tambour(1.2 * T, 3, 26), 22.0, .7)
	[j(carton(40 + i, .05), 24 + i * .2, .9, .3 * (-1) ** i) for i in range(5)]; j(grosse(.8, 3), 25.6, 1.0); j(tintement((784, 740, 698), .09, .5), 26, .7); j(coup(.2, s=4), 29.4, .7); j(coup(.2, s=5), 33, .7); j(coup(.24, s=6), 35.4, .8); j(tintement((1047, 1319, 1568, 2093, 2637), .045), 38, 1.0); j(coup(.4, 210, 42, 1.1, 7), 38, 1.1)
	for n in (43, 47): j(carton(n, .06), n, 1.0); j(piece(), n + .6, .7)
	j(clap(4), 51, 1.0); j(grosse(.8, 5), 51, .9)
	for i in range(4): j(pop(380 + 70 * i), 54 + 2 * i, .8); j(tintement((988 + 110 * i, 1319 + 150 * i), .05), 54.4 + 2 * i, .7)
	j(coup(.2, s=8), 62, .7); j(coup(.3, 190, 45, 1.0, 4), 64, 1.1); [j(piece(), 64.4 + i * .5, .6) for i in range(3)]; [j(carton(60 + i, .05), 67 + i * .2, .9, .4 * (-1) ** i) for i in range(6)]; j(grosse(.6, 9), 67, .8); j(tintement(), 68.4, .6); j(clap(2), 75, .7); return b * 1.2
son.musique, son.bruits = musique, bruits
if __name__ == '__main__': son.faire()
