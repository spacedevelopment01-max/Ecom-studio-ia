"""Le son de « Il était une fois » : un électro swing libre de droits (CC0) à 138,46 temps par minute, des pages qu'on tourne, du papier et des ressorts fabriqués ici. Aucun bruit de vent."""
import os, pathlib, sys; sys.path.insert(0, str(pathlib.Path(__file__).resolve().parents[1] / 'v2'))
import numpy as np, son
from son import S, lire, pose
T = 13 / 30; b_ = lambda n: n * T; D = .243 / .989 + float(os.environ.get('DEBUT', 0)) * T; son.FIN = 54 * T; son.N = int(son.FIN * S)
son.PH = [('w5', 'Il était', .02, 2.5, dict(plus=1)), ('w5', 'Jamais', b_(6) + .02, .8, dict(k=.95, g=1.15)), ('w5', 'Un jour', b_(8) + .02, 1.68, dict(plus=1)), ('w5', 'Et clap', b_(12) + .05, .8, dict(k=1.0, g=1.1)), ('w5', 'Un renard', b_(14) + .05, 1.0), ('w5', 'Un château', b_(17) + .05, 1.0), ('w5', 'Un pirate', b_(20) + .05, 1.0), ('w5', 'Une fusée', b_(23) + .05, 1.0), ('w5', 'Un fantôme', b_(26) + .05, 1.0),
	('w5', 'Chaque page', b_(29) + .05, 1.62), ('w5', 'Et elles', b_(33) + .05, 1.62), ('w5', "C'est la fin", b_(37) + .05, .8), ('w5', 'Mais non', b_(39.5) + .02, .62, dict(k=1.0, g=1.2)), ('w5', 'Ce n', b_(41) + .05, 1.1), ('w5', 'Et toi', b_(45.5), 1.95, dict(plus=1))]
def musique():
	x = lire(os.environ['MUSIQUE']); b = np.zeros((2, son.N), np.float32); fx = .005
	def m(n0, a, z, v=1.0): i = max(0, int((D + n0 * T - fx * (a > 0)) * S)); pose(b, x[:, i:int((D + (n0 + z - a) * T) * S)], max(0, a * T - fx), v, .004, .008)
	m(0, 0, 6); m(6.5, 6.5, 11.5); m(12.75, 12.75, 37); m(37, 37, 39, .5); m(40, 40, 53); q = x[:, int((D + 32 * T) * S):int((D + 33.2 * T) * S)]; pose(b, q * np.exp(-3 * np.arange(q.shape[1]) / S), 53 * T, 1, .003, .2); return b * .95
R = np.random.default_rng(5)
def papier(d=.12, v=1.0, g=30, n=7):
	"""un froissement de papier : de petits craquements secs, très courts, jamais un souffle"""
	N = int(d * S); y = np.zeros(N)
	for i in range(n): a = int(R.uniform(0, .75) * N); l = int(R.uniform(.004, .014) * S); q = R.normal(0, 1, l) * np.exp(-np.arange(l) / S * 380); y[a:a + l] += q[:N - a] * R.uniform(.4, 1)
	y = np.diff(np.concatenate([[0], y])); y = np.convolve(y, np.ones(3) / 3, 'same') * v * np.exp(-g * .2 * np.arange(N) / S); return np.stack([y, np.roll(y, 40)]).astype(np.float32)
def ressort(f0=240, f1=720, d=.16, v=.5):
	n = int(d * S); t = np.arange(n) / S; f = f0 + (f1 - f0) * (t / d) ** .6; y = np.sin(2 * np.pi * np.cumsum(f) / S) * np.exp(-9 * t) * v; return np.stack([y, y]).astype(np.float32)
def cloche(F, d=.7, v=.4, e=.055):
	n = int((d + e * len(F)) * S); y = np.zeros(n)
	for i, f in enumerate(F): a = int(i * e * S); t = np.arange(n - a) / S; y[a:] += (np.sin(2 * np.pi * f * t) + .35 * np.sin(2 * np.pi * f * 2.76 * t) * np.exp(-12 * t)) * np.exp(-6 * t) * v
	return np.stack([y, y]).astype(np.float32)
def coup(f=95, d=.4, v=1.0, c=.5): n = int(d * S); t = np.arange(n) / S; y = np.sin(2 * np.pi * (f * t + f * .10 * (1 - np.exp(-26 * t)))) * np.exp(-9 * t) * v; k = int(.012 * S); y[:k] += R.normal(0, 1, k) * np.exp(-np.arange(k) / S * 420) * c; return np.stack([y, y]).astype(np.float32)
def bruits():
	b = np.zeros((2, son.N), np.float32); j = lambda y, t, v=1.0, pan=0.0: pose(b, y.copy(), max(0, t * T), v * .5, .0005, .012, pan)
	for n in (8, 12, 14, 17, 20, 23, 26, 29, 33, 37, 41, 44): j(papier(.20, 1.5, 12, 14), n - .5, 1.3, .3); j(papier(.10, 1.2, 20, 6), n - .05, 1.1, -.3); j(coup(150, .16, .5, .5), n + .1, .8)
	for n, k in ((0, 5), (8, 4), (14, 6), (17, 6), (20, 5), (23, 5), (26, 6), (29, 5), (33, 8), (41, 9), (44, 6)): [j(ressort(200 + 60 * i, 560 + 110 * i), n + .12 + i * .13, .55, .5 * np.sin(i * 2)) for i in range(k)]
	[j(coup(1900, .03, .35, .6), i * .5, .35, .3) for i in range(12)]; [j(coup(1900, .03, .4, .6), 6 + i * .25, .4, .3) for i in range(8)]   # l'horloge, qui s'emballe
	[j(papier(.09, 1.5, 24, 6), 6.3 + i * .11, 1.0, .4 * (-1) ** i) for i in range(8)]; j(coup(80, .5, 1.1), 6.05, 1.1)
	j(cloche([784, 988, 1175, 1568, 1976], .8, .3), 9.0, .8); [j(cloche([1319 + 130 * i], .3, .22), 9.6 + i * .25, .6, .5 * np.sin(i)) for i in range(7)]
	j(coup(210, .14, 1.3, 2.2), 12.76, 1.7); j(coup(75, .6, 1.2), 12.78, 1.3); [j(papier(.07, 1.2, 24, 4), 12.9 + i * .1, .7, .6 * (-1) ** i) for i in range(8)]
	j(cloche([523, 659, 784], .4, .3), 14.2, .7); j(cloche([784, 784, 1047], .6, .32, .11), 17.2, .8); j(coup(70, .4, .8), 21, .8); j(coup(60, .9, 1.2, 1.4), 23.8, 1.3); [j(coup(70 + 3 * i, .10, .6, .5), 23.9 + i * .15, .6) for i in range(12)]; [j(ressort(420 + 90 * np.sin(i), 760, .24, .45), 26.6 + i * .5, .7, .5 * (-1) ** i) for i in range(4)]
	[j(cloche([784 * 2 ** (i / 6)], .4, .32), 29.05 + i * .17, .8, (i - 2) * .3) for i in range(5)]; j(coup(110, .9, .8, .1), 37.05, .7); j(coup(80, .5, 1.2, 1.2), 39.5, 1.4); j(ressort(180, 1200, .3, .6), 39.5, 1.0); j(coup(75, .5, 1.1), 41, 1.1)
	[j(coup(92 + 14 * i, .4, 1.0, .7), 44.15 + i * .17, 1.0, (i - 1.5) * .3) for i in range(4)]; j(cloche([1047, 1319, 1568, 2093], .9, .32), 45.0, .8); j(ressort(300, 900), 45.9, .8); j(cloche([1568, 2093], .8, .3), 53, .8); return b * 1.2
son.musique, son.bruits = musique, bruits
if __name__ == '__main__': son.faire()
