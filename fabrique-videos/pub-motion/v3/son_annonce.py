"""Le son de « Dans un monde… » : une poursuite d'orchestre libre de droits (CC0) à 160 temps par minute, des tambours, des chocs et des braams fabriqués ici. Aucun bruit de vent."""
import os, pathlib, sys; sys.path.insert(0, str(pathlib.Path(__file__).resolve().parents[1] / 'v2'))
import numpy as np, son
from son import S, lire, pose
T = .375; b_ = lambda n: n * T; D = .0167 + float(os.environ.get('DEBUT', 0)) * T; son.FIN = 60 * T; son.N = int(son.FIN * S)
son.PH = [('w2', 'Dans un monde', .03, 2.55, dict(plus=1, k=.98, g=1.1)), ('w2', 'quelqu', b_(7) + .05, .75, dict(k=.95)), ('w2', 'non', b_(9) + .02, .5, dict(k=1.0, g=1.25)), ('w2', 'Cette année', b_(12) + .05, .65), ('w2', 'un logiciel', b_(14) + .02, 1.3, dict(k=.95)), ('w2', 'Il trouve', b_(18) + .06, .68, dict(k=.95)), ('w2', 'Il écrit', b_(20) + .02, .70, dict(k=1.14)), ('w2', 'Il fait la voix', b_(22) + .08, .66, dict(k=1.0)), ('w2', 'Les images', b_(24) + .10, .60), ('w2', 'Le montage', b_(26) + .10, .56),
	('w2', 'Et il fait tout', b_(28) + .08, .85), ('w2', 'tout seul', b_(30.6) + .02, .6, dict(k=1.0)), ('w2', 'Clap', b_(34) + .20, .5, dict(k=1.0, g=1.45)), ('w2', 'Bientôt', b_(45) + .05, 1.9, dict(plus=1)), ('w2', 'Popcorn', b_(50.2) + .05, 1.4)]
son.PH = [(*q[:4], {**(q[4] if len(q) > 4 else {}), 'g': (q[4].get('g', 1) if len(q) > 4 else 1) * 1.32}) for q in son.PH]   # la voix passe devant l'orchestre
R = np.random.default_rng(9); st = lambda y: np.stack([y, y]).astype(np.float32)
def musique():
	x = lire(os.environ['MUSIQUE']); b = np.zeros((2, son.N), np.float32); fx = .005
	def m(n0, a, z, v=1.0): i = max(0, int((D + n0 * T - fx * (a > 0)) * S)); pose(b, x[:, i:int((D + (n0 + z - a) * T) * S)], max(0, a * T - fx), v, .004, .008)
	m(0, 0, 8.6); m(-22, 12, 18, 1.35); m(-16, 18, 28); m(16, 34, 44); m(26, 44, 58.5); q = x[:, int((D + 32 * T) * S):int((D + 34 * T) * S)]; pose(b, q * np.exp(-3 * np.arange(q.shape[1]) / S), 58.5 * T, .9, .003, .2); return b * .95
def grosse(f=48, d=1.4, v=1.0, c=.5):
	n = int(d * S); t = np.arange(n) / S; y = np.sin(2 * np.pi * (f * t + f * .16 * (1 - np.exp(-18 * t)))) * np.exp(-3.6 * t) * v; y += .5 * np.sin(2 * np.pi * (f * 2.02 * t + 4 * (1 - np.exp(-30 * t)))) * np.exp(-9 * t) * v; k = int(.05 * S); y[:k] += np.convolve(R.normal(0, 1, k), np.ones(6) / 6, 'same') * np.exp(-np.arange(k) / S * 90) * c * 2; return st(y)
def braam(f=55, d=1.6, v=.5):
	n = int(d * S); t = np.arange(n) / S; y = sum(np.tanh(2.2 * np.sin(2 * np.pi * f * q * t + 1.6 * np.sin(2 * np.pi * f * q * t) * np.exp(-1.5 * t))) * a for q, a in ((1, 1), (1.004, .8), (1.498, .5), (2.003, .35))); k = np.convolve(y, np.ones(18) / 18, 'same'); return st(k * np.minimum(1, t / .015) * np.exp(-1.9 * t) * v * .5)
def verre(d=.6, v=.5):
	n = int(d * S); y = np.zeros(n)
	for i in range(26): a = int(R.uniform(0, .28) * S); f = R.uniform(2200, 7400); t = np.arange(n - a) / S; y[a:] += np.sin(2 * np.pi * f * t) * np.exp(-R.uniform(16, 44) * t) * R.uniform(.1, .4)
	return st(y * v)
def pop(f=420): n = int(.045 * S); t = np.arange(n) / S; y = np.sin(2 * np.pi * (f + 900 * np.exp(-140 * t)) * t) * np.exp(-85 * t); k = 60; y[:k] += R.normal(0, .8, k) * np.exp(-np.arange(k) / 16); return st(y)
def bruits():
	b = np.zeros((2, son.N), np.float32); j = lambda y, t, v=1.0, pan=0.0: pose(b, y.copy(), max(0, t * T), v * .5, .0005, .02, pan)
	j(grosse(), 0, 1.2); j(braam(), 0, .8); [j(grosse(55, .5, .9, .8), n, .8) for n in (2, 4.25)]; j(grosse(42, 2.0, 1.3, 1.0), 9.03, 1.8); j(braam(49, 1.3, .6), 9.03, 1.2); j(verre(.5, .5), 9.05, .7)
	j(grosse(50, .9), 12, 1.1); [j(grosse(58, .4, .9, .9), n, .9) for n in (14, 14.75, 15.5, 16, 16.75, 17.5)]; j(braam(55, 1.5, .5), 14, 1.0)
	j(verre(.7, .7), 18.42, 1.2); j(grosse(56, .7), 18.42, 1.1); [j(grosse(56, .6, 1, .9), n, 1.0) for n in (20, 22, 24.25)]; j(braam(65, .8, .5), 22.1, .8)
	c = st(np.concatenate([R.normal(0, 1, 260) * np.exp(-np.arange(260) / 70), np.zeros(200)])); j(c, 26.53, 1.8); j(grosse(190, .12, 1.2, 2), 26.53, 1.2); j(grosse(52, .9), 26.55, 1.2)
	j(grosse(70, .5, .8, .2), 28, .7); [j(grosse(60, .16, .8, .2), n, .5) for n in (29, 29.35, 31.9, 32.25, 33, 33.35)]; [j(st(np.sin(2 * np.pi * (330 + 24 * np.sin(np.arange(4000) / 130)) * np.arange(4000) / S) * np.hanning(4000) * .22), n, .6) for n in (30.0, 32.5)]   # un cœur qui bat, le fauteuil qui grince
	j(grosse(40, 2.2, 1.4, 1.2), 34.05, 2.0); j(braam(55, 1.8, .7), 34.05, 1.4); j(verre(.6, .4), 34.1, .7); [j(grosse(58, .4, 1, 1), n, 1.05) for n in (36, 37, 38, 39, 40, 41, 42, 43)]; j(grosse(42, 2.0, 1.3, 1), 44.03, 1.7); j(braam(55, 1.8, .6), 44.03, 1.2); j(grosse(60, .4, .9, .6), 46.4, .8)
	[j(pop(R.uniform(300, 620)), 50 + 5.5 * R.uniform(0, 1) ** .8, R.uniform(.35, .9), R.uniform(-.8, .8)) for _ in range(95)]; j(grosse(48, 1.3), 58.5, 1.1); return b * 1.15
son.musique, son.bruits = musique, bruits
if __name__ == '__main__': son.faire()
