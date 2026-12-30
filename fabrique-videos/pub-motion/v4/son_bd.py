"""Le son de « Le combat » : « Fast cheerful punk rock » (lo-fi, licence CC0), 200 temps par minute. Aucun bruit de vent."""
import os, pathlib, sys; ICI = pathlib.Path(__file__).resolve().parent; sys.path[:0] = [str(ICI.parent / 'v2'), str(ICI)]
import numpy as np, son
from son import S, lire, pose
from bruit import *
T = .3; b_ = lambda n: n * T; TM = .30006; son.FIN = 86 * T; son.N = int(son.FIN * S)
son.PH = [('w9', 'À ma gauche', .03, 1.12, dict(plus=1)), ('w9', 'À ma droite', b_(4) + .02, 1.2, dict(plus=1)), ('w9', 'Il gagne', b_(8) + .06, 1.05), ('w9', 'Premier round', b_(12) + .02, .72), ('w9', 'Aïe', b_(15), .5, dict(k=1.0, g=1.2)), ('w9', "Pas d'idée", b_(16.8), .85), ('w9', 'Deuxième round', b_(20) + .02, .74), ('w9', 'Ouille', b_(23), .55, dict(k=1.0, g=1.2)), ('w9', 'Les sous-titres', b_(25) + .05, .85),
	('w9', 'Tu es au tapis', b_(28) + .02, 1.05), ('w9', 'Un', b_(32), .4), ('w9', 'Deux', b_(34), .45, dict(n=1)), ('w9', 'Attendez', b_(36) + .02, .65), ('w9', 'Qui monte', b_(38.4), 1.5), ("w9", "C'est Clap", b_(44) + .02, 1.1, dict(g=1.15)), ('w9', "L'idée", b_(48) + .01, .5), ('w9', 'Boum', b_(50), .5, dict(k=1.0, g=1.2)), ('w9', 'La voix', b_(52) + .01, .5), ('w9', 'Paf', b_(54), .5, dict(k=1.0, g=1.2)), ('w9', 'Les images', b_(56) + .01, .56), ('w9', 'Bam', b_(58), .5, dict(k=1.0, g=1.2)),
	('w9', 'Le montage', b_(60) + .01, .66), ('w9', 'K', b_(62.4), 1.0, dict(k=1.0, g=1.25)), ('w9', 'Et le vainqueur', b_(66) + .02, 1.45, dict(plus=1)), ('w9', 'Sans même', b_(72) + .02, 1.1), ('w9', 'Alors', b_(77.2), 2.2, dict(plus=2))]
def musique():
	x = lire(os.environ['MUSIQUE']); b = np.zeros((2, son.N), np.float32)
	def m(n0, a, z, v=1.0): pose(b, x[:, max(0, int((n0 * TM - .004) * S)):int((n0 + z - a) * TM * S)], max(0, a * T - .004), v, .003, .008)
	m(8, 0, 36); m(80, 36, 85.5); t = np.arange(son.N) / S
	for a, z, k in ((b_(28.6), b_(35.8), .5), (b_(38.2), b_(43.7), .45), (b_(62.35), b_(62.9), .9)): b *= 1 - k * np.clip(np.minimum((t - a) / .06, (z - t) / .06), 0, 1).astype(np.float32)   # le compte de l'arbitre, le suspense, et le silence d'un instant sur le K.O.
	b[:, int(85.4 * T * S):] *= np.linspace(1, 0, son.N - int(85.4 * T * S)); return b * .80
def bruits():
	b = np.zeros((2, son.N), np.float32); j = lambda y, n, v=1.0, pan=0.0: pose(b, y.copy(), n * T, v * .5, .001, .02, pan)
	j(cloche(), 0, .8); j(coup(s=1), 4, .8); j(coup(s=2), 8, .7)
	for a in (12, 20): j(cloche(), a, .9); j(cloche(), a + .6, .7); j(coup(.4, 200, 40, 1.0, a), a + 3, 1.35); j(ressort(), a + 3.3, .35)
	j(grosse(), 28, 1.2); j(coup(s=5), 32, .8); j(coup(s=6), 34, .8); j(clap(1), 44, 1.2); j(grosse(), 44, .8); j(tintement((784, 1047, 1319, 1568)), 44.3, .6)
	for i, a in enumerate((48, 52, 56)): j(clap(a), a, .5); j(coup(.4, 210, 42, 1.0, a), a + 2, 1.4, .25 * (-1) ** i); j(piece(), a + 2.4, .6)
	j(coup(.4, 220, 40, 1.1, 77), 62.4, 1.2); j(grosse(1.1, 8), 62.4, 1.5); [j(cloche(988), 66 + i * .5, .7 - .1 * i) for i in range(3)]; j(tintement((784, 988, 1175, 1568)), 69, .7); j(coup(s=9), 72, .7); j(clap(4), 76, 1.0); j(grosse(.7, 4), 76, .8); [j(toc(700 + 120 * i), 77 + i, .5) for i in range(3)]; j(clap(6), 84, .9); return b * 1.2
son.musique, son.bruits = musique, bruits
if __name__ == '__main__': son.faire()
