"""Le son de « Code secret » : « Boss Battle #3 » (licence CC0) à 150 temps par minute, et des bruits de console fabriqués ici (ondes carrées). Aucun bruit de vent."""
import os, pathlib, sys; sys.path.insert(0, str(pathlib.Path(__file__).resolve().parents[1] / 'v2'))
import numpy as np, son
from son import S, lire, pose
T = .4; b_ = lambda n: n * T; D = .0034 / 1.0339; son.FIN = 58 * T; son.N = int(son.FIN * S)
son.PH = [('w1', 'Niveau un', .03, .6), ('w1', 'Trouver une idée', b_(1.68), .9, dict(k=.90, g=1.4)), ('w1', 'Raté', b_(4), .6, dict(k=.95, g=1.15)), ('w1', 'Niveau deux', b_(6) + .02, .6), ('w1', 'Écrire le texte', b_(8), .75), ('w1', 'Aïe', b_(10), .7, dict(k=.95, g=1.15)), ('w1', 'Niveau trois', b_(12) + .02, .65), ('w1', 'Le montage', b_(13.8), .86, dict(k=.86, g=1.5)), ('w1', 'Oh non', b_(16), .95, dict(plus=1)), ('w1', 'Partie perdue', b_(19) + .06, .8, dict(k=1.0)),
	('w1', 'Attends', b_(22) + .02, 1.5, dict(plus=1)), ('w1', 'C\u00a0', b_(26), .38), ('w1', 'L\u00a0', b_(27), .38), ('w1', 'A\u00a0', b_(28), .38), ('w1', 'P\u00a0', b_(29), .38), ('w1', 'Mode automatique', b_(30) + .03, .74), ('w1', 'Un quiz', b_(32) + .02, .6), ('w1', 'Une enquête', b_(34) + .02, .6), ('w1', 'Un dessin', b_(36) + .02, .72), ('w1', 'Une histoire', b_(38) + .02, 1.0),
	('w1', 'Et le boss', b_(41) + .02, .6), ('w1', 'Pulvérisé', b_(43) + .20, .8, dict(k=.98, g=1.2)), ('w1', 'Trente-sept', b_(46) + .05, 1.15), ('w1', 'Et toi', b_(52) - .1, 1.75, dict(plus=1))]
def musique():
	x = lire(os.environ['MUSIQUE']); b = np.zeros((2, son.N), np.float32); fx = .004
	def m(n0, a, z, v=1.0): i = max(0, int((D + n0 * T - fx * (a > 0)) * S)); pose(b, x[:, i:int((D + (n0 + z - a) * T) * S)], max(0, a * T - fx), v, .003, .006)
	m(0, 0, 4, 1); m(4, 4.25, 10); m(10, 10.25, 19); m(32, 22, 30, 1.35); m(96, 30.1, 43); m(109.25, 43.25, 57); q = x[:, int((D + 124 * T) * S):int((D + 125.4 * T) * S)]; pose(b, q * np.exp(-3 * np.arange(q.shape[1]) / S), 57 * T, 1, .003, .2); t = np.arange(son.N) / S
	for a, z in ((.62, 1.44), (5.46, 6.12)): b *= 1 - .62 * np.clip(np.minimum((t - a) / .05, (z - t) / .08), 0, 1).astype(np.float32)   # la musique s'efface sous « Trouver une idée » et « Le montage »
	return b * .95
def carre(F, d, r=.5, v=.5, chute=4.0):
	"""une note de console : F = fréquence, ou liste de fréquences jouées à la suite"""
	F = np.atleast_1d(np.array(F, float)); n = int(d * S); f = np.repeat(F, -(-n // len(F)))[:n]; p = np.cumsum(f) / S % 1; y = np.where(p < r, 1.0, -1.0) * v * np.exp(-chute * np.arange(n) / S); y = np.round(y * 8) / 8; k = np.ones(4) / 4; return np.stack([np.convolve(y, k, 'same')] * 2).astype(np.float32)
def boum(d, v=.8, g=4, seed=0):
	r = np.random.default_rng(seed); n = int(d * S); pas = np.linspace(14, 70, n); i = np.cumsum(1 / pas).astype(int); y = r.choice([-1.0, 1.0], i[-1] + 2)[i] * np.exp(-g * np.arange(n) / S) * v; y += np.sin(2 * np.pi * np.cumsum(np.linspace(130, 34, n)) / S) * np.exp(-6 * np.arange(n) / S) * v; return np.stack([y, y]).astype(np.float32)
def bruits():
	b = np.zeros((2, son.N), np.float32); j = lambda y, t, v=1.0, pan=0.0: pose(b, y.copy(), t * T, v * .5, .001, .02, pan)
	piece = lambda: carre([988, 1319, 1319, 1319], .22, .5, .45, 9); saut = lambda: carre(np.linspace(260, 760, 14), .16, .25, .4, 5); touche = lambda: carre([660, 880], .07, .5, .4, 12); mal = lambda: carre(np.linspace(520, 90, 20), .42, .5, .5, 3)
	for n in (0, 6, 12): j(carre([523, 659, 784, 1047], .22, .5, .4, 5), n, .7)
	j(saut(), 2.4, .3); j(mal(), 4.0); j(boum(.35, .6, 9), 4.05, .8); [j(boum(.12, .5, 26, i), 6.6 + i * .5, .55, .4 * (-1) ** i) for i in range(6)]; j(boum(.5, .9, 7, 9), 10, 1.1); j(mal(), 10.1, .7); [j(carre([1400, 900], .05, .5, .3, 20), 12.6 + i * .5, .6 if i < 2 else .12, .4 * (-1) ** i) for i in range(7)]
	j(boum(.9, .9, 4, 3), 16, 1.0); j(carre(np.tile([92, 110], 9), .7, .5, .45, 2.5), 16, .8); j(boum(.4, .8, 8, 5), 18.6); j(mal(), 18.65)
	j(carre([392, 370, 349, 330, 330, 330], 1.05, .5, .42, 1.6), 19.05, .9); [j(boum(.14, .5, 20, 20 + i), 19.35 + i * .4, .6) for i in range(2)]; [j(touche(), 22.6 + i * .5, .5) for i in range(4)]
	for i, f in enumerate((523, 659, 784, 1047)): j(carre([f, f * 1.5, f * 2], .24, .5, .5, 6), 26 + i, 1.1); j(boum(.12, .5, 26, 30 + i), 26 + i, .7)
	j(carre([523, 659, 784, 1047, 1319, 1568, 2093, 1568, 2093], .5, .25, .5, 2.4), 30, 1.0); j(boum(.5, .8, 7, 40), 30.1, .9)
	for n in (32, 34, 36, 38): j(piece(), n + .05, 1.0); [j(piece(), n + .6 + i * .33, .35, .5 * (-1) ** i) for i in range(4)]
	[j(carre([880, 660], .10, .5, .35, 8), 41 + i * .25, .5) for i in range(4)]; j(carre(np.tile([220, 330, 440], 12), .34, .5, .5, .4), 42.2, .8); j(boum(1.1, 1.0, 9, 50), 43, 1.35); [j(piece(), 45 + i * .25, .5, .5 * (-1) ** i) for i in range(4)]
	[j(carre([700 + 26 * i], .035, .5, .35, 18), 46 + 2.6 * (i / 37) ** 1.7, .6, .5 * np.sin(i)) for i in range(37)]; j(carre([784, 1047, 1319, 1568], .34, .5, .5, 4), 48.65, 1.0)
	[j(boum(.14, .6, 18, 60 + i), 50.35 + .15 * i, .8) for i in range(4)]; [j(touche(), 52 + i, .55) for i in range(5)]; j(carre([1047, 1319, 1568, 2093], .4, .5, .5, 4), 57, 1.0); return b * 1.25
son.musique, son.bruits = musique, bruits
if __name__ == '__main__': son.faire()
