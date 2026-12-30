"""Le son de « J'ai juste lâché la bille » : une petite fanfare libre de droits (CC0) ramenée à 120 temps par minute, des rebonds, un xylophone et des ressorts fabriqués ici. Aucun bruit de vent."""
import os, pathlib, sys; sys.path.insert(0, str(pathlib.Path(__file__).resolve().parents[1] / 'v2'))
import numpy as np, son
from son import S, lire, pose
T = .5; b_ = lambda n: n * T; D = float(os.environ.get('PHASE', .4369)) + float(os.environ.get('DEBUT', 0)) * T; son.FIN = 44 * T; son.N = int(son.FIN * S)
son.PH = [('w3', 'Cette bille', .03, 1.35), ('w3', 'Elle choisit un thème', b_(2.8), 1.15), ('w3', 'Elle choisit un style', b_(5.6), 1.0), ('w3', 'Et là', b_(8.7), 1.55, dict(plus=1)), ('w3', "L'idée", b_(12.1), .6), ('w3', "L'histoire", b_(14.1), .8), ('w3', 'La voix', b_(16.1), .7), ('w3', 'Les images', b_(18.1), .8), ('w3', 'La musique', b_(20.05), .8), ('w3', 'Et…', b_(22.5), .5), ('w3', 'clap', b_(24) + .02, .7, dict(k=1.0, g=1.2)), ('w3', 'Oh', b_(26.2), .8, dict(plus=1)), ('w3', 'Des vidéos', b_(28.1), 1.05, dict(plus=1)), ('w3', 'Et moi', b_(32), .5), ('w3', "J'ai juste", b_(33.4), 1.2), ('w3', 'Et toi', b_(38.4), 2.4, dict(plus=1, k=.98, g=1.4))]
R = np.random.default_rng(3); st = lambda y: np.stack([y, y]).astype(np.float32)
def musique():
	x = lire(os.environ['MUSIQUE']); b = np.zeros((2, son.N), np.float32); fx = .005
	def m(n0, a, z, v=1.0): i = max(0, int((D + n0 * T - fx * (a > 0)) * S)); pose(b, x[:, i:int((D + (n0 + z - a) * T) * S)], max(0, a * T - fx), v, .004, .010)
	m(0, 0, 22.3); m(24, 24, 43); q = x[:, int((D + 32 * T) * S):int((D + 33.5 * T) * S)]; pose(b, q * np.exp(-3 * np.arange(q.shape[1]) / S), 43 * T, 1, .003, .2); return b * .95
def note(f, d=.6, v=.5): n = int(d * S); t = np.arange(n) / S; return st((np.sin(2 * np.pi * f * t) + .30 * np.sin(2 * np.pi * f * 3.93 * t) * np.exp(-22 * t) + .12 * np.sin(2 * np.pi * f * 9.2 * t) * np.exp(-60 * t)) * np.exp(-7 * t) * v)
def rebond(f=190, d=.22, v=.9): n = int(d * S); t = np.arange(n) / S; y = np.sin(2 * np.pi * (f * t + f * .05 * (1 - np.exp(-60 * t)))) * np.exp(-17 * t) * v; k = int(.004 * S); y[:k] += R.normal(0, .5, k) * np.exp(-np.arange(k) / 40); return st(y)
def ressort(f0=240, f1=720, d=.16, v=.5): n = int(d * S); t = np.arange(n) / S; f = f0 + (f1 - f0) * (t / d) ** .6; return st(np.sin(2 * np.pi * np.cumsum(f) / S) * np.exp(-9 * t) * v)
def coup(f=95, d=.4, v=1.0, c=.5): n = int(d * S); t = np.arange(n) / S; y = np.sin(2 * np.pi * (f * t + f * .10 * (1 - np.exp(-26 * t)))) * np.exp(-9 * t) * v; k = int(.012 * S); y[:k] += R.normal(0, 1, k) * np.exp(-np.arange(k) / S * 420) * c; return st(y)
def clic(v=.5, f=2600): n = int(.012 * S); t = np.arange(n) / S; return st((R.normal(0, .5, n) + np.sin(2 * np.pi * f * t)) * np.exp(-380 * t) * v)
def bruits():
	b = np.zeros((2, son.N), np.float32); j = lambda y, t, v=1.0, pan=0.0: pose(b, y.copy(), max(0, t * T), v * .5, .0005, .012, pan)
	for n, f in ((0, 196), (1, 220), (2, 247), (3, 262), (4, 294), (5, 330), (6, 294), (7, 330), (8, 392), (17, 262), (18, 294), (19, 330), (20, 392), (32, 196), (33, 196), (33.75, 196), (34.25, 196)): j(rebond(f), n, 1.1); j(ressort(f * 1.2, f * 2.6), n + .04, .5)
	j(coup(1400, .05, .8, 1), 5, .8); j(note(1047, .5, .4), 5.05, .7); j(note(1319, .5, .4), 5.25, .6); j(note(1175, .5, .4), 8.05, .7); j(note(1568, .5, .4), 8.25, .6)
	[j(clic(.45, 1500 + 40 * i), 9.05 + 2.95 * (i / 40) ** .82, .55, .4 * np.sin(i * .3)) for i in range(40)]; j(rebond(150), 9, 1.0)   # la bille sur les barreaux du toboggan, de plus en plus vite
	for i, x in enumerate((63.4, 66.15, 68.9, 71.65)): n = 12 + (x - 61.8) / 5.6; j(note((784, 988, 1175, 1568)[i], .7, .42), n, .9); j(clic(.8), n, .8)
	[j(coup(420 + 14 * i, .07, .8, 1.0), 12 + (74.6 + i * .8 + .1 - 61.8) / 5.6 + .30, .75, (i - 6) * .1) for i in range(13)]; j(coup(110, .5, .9, .4), 16, .9)
	[j(ressort(330 + 30 * i, 420 + 40 * i, .3, .3), 16.1 + .26 * i, .5) for i in range(3)]; [j(clic(.7, 900 + 120 * (i % 7)), 18 + (i % 7) * .15 + (i // 7) * .1, .55, (i % 7 - 3) * .2) for i in range(21)]
	[j(note(f, .8, .6), 20.5 + i * .25, 1.25, (i - 3.5) * .15) for i, f in enumerate((523.25, 587.33, 659.25, 698.46, 783.99, 880, 987.77, 1046.5))]; j(ressort(400, 1500, .5, .5), 22.3, .8)
	j(coup(200, .16, 1.4, 2.4), 24, 2.0); j(coup(62, .8, 1.4), 24.02, 1.6); [j(clic(.5, 700 + 500 * R.uniform()), 24.3 + 2.6 * (i / 60) ** .8, .35, R.uniform(-.8, .8)) for i in range(60)]
	[j(ressort(260 + 25 * i, 620 + 40 * i), 28 + i, .5, .5 * (-1) ** i) for i in range(4)]; [j(coup(88 + 12 * i, .4, 1.1, .8), 36 + i * .5, 1.15, (i - 1.5) * .3) for i in range(4)]; j(note(1047, .6, .4), 37.2, .7); [j(rebond(247 + 24 * i), 38.6 + i * .25, .7, (i - 2.5) * .25) for i in range(6)]; j(note(1568, .9, .4), 43, .8); return b * 1.2
son.musique, son.bruits = musique, bruits
if __name__ == '__main__': son.faire()
