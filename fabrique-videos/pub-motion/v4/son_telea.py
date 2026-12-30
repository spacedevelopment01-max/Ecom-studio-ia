"""Le son du « Téléachat » : « Funky Disco Beats » (OpenGameArt, licence CC0), 110 temps par minute. Le malheur sonne comme une vieille télé, puis la fête éclate. Aucun bruit de vent."""
import os, pathlib, sys; ICI = pathlib.Path(__file__).resolve().parent; sys.path[:0] = [str(ICI.parent / 'v2'), str(ICI)]
import numpy as np, son
from son import S, lire, pose
from bruit import *
T = 60 / 110; b_ = lambda n: n * T; TM, T0 = .54565, .0788; son.FIN = 49 * T; son.N = int(son.FIN * S)
son.PH = [('w7', 'Vous en avez marre', .03, 2.05), ('w7', 'Encore une soirée', b_(4) + .02, 1.5), ('w7', 'Alors,', b_(7) + .02, 1.5, dict(plus=1)), ('w7', 'Voici', b_(10) + .02, 1.3, dict(g=1.1)), ('w7', "Il trouve l'idée", b_(13) + .02, 1.02), ('w7', 'Il fait la voix', b_(15) + .02, 1.02), ('w7', 'Il crée', b_(17) + .02, 1.02), ('w7', "Et ce n'est pas", b_(19) + .02, 1.05), ('w7', 'Il met', b_(21) + .02, 1.02), ('w7', 'Les sous-titres', b_(23) + .02, 1.02), ('w7', 'Et il fait', b_(25) + .02, 1.05),
	('w7', 'Mais alors', b_(27) + .02, 2.1, dict(plus=2)), ('w7', 'Rien', b_(31) + .02, .9, dict(k=1.0, g=1.2)), ('w7', 'Vous choisissez', b_(33) + .02, 1.55, dict(plus=1)), ('w7', 'Et vous le payez', b_(36) + .02, 1.55), ('w7', 'Attention', b_(39) + .02, 2.1, dict(plus=1)), ('w7', 'Et vous,', b_(44.6), 1.9, dict(plus=1))]
def musique():
	x = lire(os.environ['MUSIQUE']); b = np.zeros((2, son.N), np.float32); m = lambda n0, z: x[:, max(0, int((T0 + n0 * TM - .004) * S)):int((T0 + z * TM) * S)].copy()
	v = m(40, 46.9).mean(0); v = np.tanh(2.2 * passe(v, 420, 2600)) * .5; v *= 1 + .05 * np.sin(2 * np.pi * 5.2 * np.arange(len(v)) / S); pose(b, duo(v), 0, .95, .003, .02)   # la vieille télé en noir et blanc
	pose(b, m(48, 87), b_(10) - .004, 1.0, .003, .008); t = np.arange(son.N) / S
	for a, z, k in ((b_(30.75), b_(31.0), .85), (b_(38.7), b_(39.0), .6)): b *= 1 - k * np.clip(np.minimum((t - a) / .03, (z - t) / .02), 0, 1).astype(np.float32)
	q = int(48.2 * T * S); b[:, q:] *= np.linspace(1, 0, son.N - q); return b * .80
def bruits():
	b = np.zeros((2, son.N), np.float32); j = lambda y, n, v=1.0, pan=0.0: pose(b, y.copy(), n * T, v * .5, .001, .02, pan)
	[j(coup(.16, 150 + 30 * (i % 3), 70, .9, i), .3 + i * .27, .5, .3 * (-1) ** i) for i in range(12)]; j(klaxon((165, 175), .34), 2.7, .8); [j(toc(1500 if i % 2 else 1150, .05, i), 4 + i * .25, .55) for i in range(12)]; j(coup(.3, 120, 50, .5, 3), 5.0, .7)
	j(grosse(.6, 2), 7, 1.0); j(clap(2), 7.5, .8); j(clap(3), 8.1, 1.0); j(tambour(1.3 * T, 4), 8.6, .8)
	j(grosse(.9, 5), 10, 1.0); j(clap(5), 10.7, 1.0); j(tintement((784, 988, 1175, 1568)), 11.4, .8)
	for i, n in enumerate((13, 15, 17, 21, 23, 25)): j(coup(.22, 170, 60, .7, n), n, .8); j(tintement((1175 + 60 * i, 1568 + 80 * i), .06), n + .25, .7)
	j(coup(s=7), 19, .9); j(coup(s=8), 19.5, .9); [j(piece(), 19.2 + i * .25, .35, .4 * (-1) ** i) for i in range(6)]
	j(ressort(200), 27.1, .5); j(pop(380), 28.1, .7); j(pop(520), 28.8, .7); j(clap(9), 31, 1.1); j(grosse(.9, 9), 31, 1.0); j(tintement((784, 988, 1175, 1568, 1976)), 31.4, .9)
	for n in (33.37, 34.72): j(toc(500, .06), n, 1.0); j(piece(), n + .08, .8)
	[j(piece(), 36 + i * .21, .4, .5 * (-1) ** i) for i in range(12)]; j(coup(.3, 190, 45, 1.0, 4), 37.4, 1.1); [j(klaxon((523, 659), .15), 39 + i * .5, .55) for i in range(3)]; [j(pop(420 + 90 * (i % 4), .06), 41 + i * .17, .4, .4 * (-1) ** i) for i in range(12)]
	j(grosse(.8, 6), 43, .9); j(clap(8), 43.6, .8); j(tintement(), 44, .7); j(clap(1), 48, .7); return b * 1.2
son.musique, son.bruits = musique, bruits
if __name__ == '__main__': son.faire()
