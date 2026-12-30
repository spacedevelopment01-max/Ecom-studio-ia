"""Le son du « Métro » : « Hyper Ultra-Racing » (OpenGameArt, licence CC0), 168 temps par minute. Aucun bruit de vent."""
import os, pathlib, sys; ICI = pathlib.Path(__file__).resolve().parent; sys.path[:0] = [str(ICI.parent / 'v2'), str(ICI)]
import numpy as np, son
from son import S, lire, pose
from bruit import *
T = 60 / 168; b_ = lambda n: n * T; TM, T0 = .35693, .1928; son.FIN = 60 * T; son.N = int(son.FIN * S)
son.PH = [('w8', 'Attention', .03, .80), ('w8', 'Trafic interrompu', b_(2.5), 2.30), ('w8', 'Motif', b_(9) + .02, 1.40, dict(plus=1)), ('w8', 'Prends plutôt', b_(13) + .02, 1.32), ('w8', 'Départ', b_(17) + .02, 1.02), ('w8', "L'idée", b_(20) + .01, .66), ('w8', "L'histoire", b_(22) + .01, .66), ('w8', 'La voix', b_(24) + .01, .66), ('w8', 'Les images', b_(26) + .01, .66), ('w8', 'La musique', b_(28) + .01, .68), ('w8', 'Et on ne', b_(30) + .02, 1.38), ('w8', 'Terminus', b_(34) - .04, 2.11, dict(plus=1, de=-.08)),
	('w8', 'Toi,', b_(40) + .02, 1.74, dict(plus=1)), ('w8', 'Un seul ticket', b_(45) + .02, 2.08, dict(plus=1)), ('w8', 'Et toi', b_(52.6), 2.10, dict(plus=1))]
def musique():
	x = lire(os.environ['MUSIQUE']); b = np.zeros((2, son.N), np.float32); m = lambda n0, z: x[:, max(0, int((T0 + n0 * TM - .004) * S)):int((T0 + z * TM) * S)].copy()
	d = m(64, 66.5); n = len(d[0]); q = int(1.7 * T * S); p = np.concatenate([np.arange(q), q + np.cumsum(np.linspace(1, 0, n - q))]); d = np.stack([np.interp(p, np.arange(n), c) for c in d]).astype(np.float32); pose(b, d, 0, 1.0, .003, .03)   # la rame freine : la musique ralentit et s'arrête
	pose(b, m(19, 76), b_(4) - .004, 1.0, .003, .008); t = np.arange(son.N) / S
	for a, z, g in ((b_(16.6), b_(17), .9), (b_(33.7), b_(34), .5)): b *= 1 - g * np.clip(np.minimum((t - a) / .03, (z - t) / .02), 0, 1).astype(np.float32)
	q = int(59 * T * S); b[:, q:] *= np.linspace(1, 0, son.N - q); return b * .80
def bruits():
	b = np.zeros((2, son.N), np.float32); j = lambda y, n, v=1.0, pan=0.0: pose(b, y.copy(), n * T, v * .5, .001, .02, pan)
	j(gong((784, 659), .13, .6), 0, .8); j(coup(.3, 150, 45, .8, 1), 2.4, 1.0); [j(toc(760 + 60 * (i % 5), .05, i), 4.2 + i * .33, .5, .4 * (-1) ** i) for i in range(12)]
	[j(toc(1300 + 200 * (i % 3), .035, i), 9 + i * .125, .5) for i in range(20)]; j(grosse(.6, 2), 13, .9); j(tintement((784, 988, 1175)), 13.4, .7); [j(toc(880, .05), 15 + i * .4, .5) for i in range(4)]; j(grosse(.8, 3), 17, 1.1); j(clap(3), 17, .8)
	for i in range(5): j(coup(.22, 175, 60, .8, i), 20 + 2 * i, .8); j(tintement((988 + 90 * i, 1319 + 120 * i), .05), 20.4 + 2 * i, .7)
	[j(coup(.12, 140, 80, .5, i), 30 + i * .5, .5, .5 * (-1) ** i) for i in range(8)]; j(gong(), 34, .8); j(coup(s=5), 34, .9); j(clap(6), 35.6, .8); j(coup(.2, s=8), 37, .7); [j(pop(400 + 80 * i), 40.4 + i * .8, .6) for i in range(5)]; j(coup(.2, 180, 60, .7, 9), 45, .8); j(coup(.24, 230, 60, 1.2, 6), 47.5, 1.2); j(piece(), 47.9, .9); j(grosse(.7, 7), 51, .9); [j(toc(620 + 90 * i, .05, i), 51 + i * .5, .6) for i in range(7)]; j(clap(7), 54.6, .7); j(gong((784, 988), .13, .6), 58.6, .6); return b * 1.2
son.musique, son.bruits = musique, bruits
if __name__ == '__main__': son.faire()
