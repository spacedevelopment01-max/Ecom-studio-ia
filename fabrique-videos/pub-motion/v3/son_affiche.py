"""Le son de « On t'a menti ! » : « Funky House » (Joth, licence CC0) à 128,57 temps par minute, une coupe sur chaque temps. Aucun bruit de vent.
  VOIX=… JOURNAUX=… MUSIQUE=… python son_affiche.py <sortie.wav> [<donnees.js>]"""
import os, pathlib, sys; sys.path.insert(0, str(pathlib.Path(__file__).resolve().parents[1] / 'v2'))
import numpy as np, son
from son import S, lire, pose
T = 14 / 30; b_ = lambda n: n * T; D = .0056 / 1.00524; son.FIN = 52 * T; son.N = int(son.FIN * S)
son.PH = [('w4', "On t'a menti", .03, .86), ('w4', 'Trois fois', b_(2) + .03, .8), ('w4', 'Mensonge numéro un', b_(4) + .03, .86), ('w4', 'Il faut montrer', b_(6) + .03, .88), ('w4', 'Faux', b_(8) + .03, .6, dict(k=.95, g=1.15)), ('w4', 'Mensonge numéro deux', b_(10) + .03, .86), ('w4', 'Il faut savoir', b_(12) + .03, 1.25), ('w4', 'Faux', b_(15) + .03, .6, dict(n=1, k=.95, g=1.15)), ('w4', 'Mensonge numéro trois', b_(17) + .03, .86), ('w4', 'Il faut y passer', b_(19) + .03, 1.25), ('w4', 'Faux', b_(22) + .5 * T, .6, dict(n=2, k=.92, g=1.2)),
	('w4', 'La vérité', b_(24) + .04, .75), ('w4', 'Tu choisis un thème', b_(26) + .03, .86), ('w4', 'tu choisis un style', b_(28) + .03, .86), ('w4', 'et Clap fait', b_(30) + .05, 1.0), ("w4", "L'idée", b_(34) + .02, .43), ('w4', 'La voix', b_(35) + .02, .43), ('w4', 'Les images', b_(36) + .02, .46), ('w4', 'La musique', b_(37) + .02, .46), ('w4', 'Tout', b_(38) + .03, .6, dict(k=.85, g=1.2)), ('w4', 'Et tu le paies', b_(40) + .05, 1.25), ('w4', 'Et toi', b_(46.6), 1.2, dict(plus=1))]
def musique():
	x = lire(os.environ['MUSIQUE']); b = np.zeros((2, son.N), np.float32); fx = .004
	def m(n0, a, z, v=1.0): i = max(0, int((D + n0 * T - fx * (a > 0)) * S)); pose(b, x[:, i:int((D + (n0 + z - a) * T) * S)], max(0, a * T - fx), v, .003, .005)
	m(0, 0, 8, .95); m(8, 8, 15); m(15, 15, 22); m(22, 22.25, 23.75); m(32, 26, 40); m(48, 40, 51); q = x[:, int((D + 59 * T) * S):int((D + 60 * T) * S)]; pose(b, q * np.exp(-3.2 * np.arange(q.shape[1]) / S), 51 * T, 1, .003, .2)
	q = lire(os.environ['MUSIQUE'], 'lowpass=f=260,lowpass=f=260', D + 24 * T, 1.7 * T); pose(b, q, 24 * T, .8, .003, .03); return b * .8
def bruits():
	b = np.zeros((2, son.N), np.float32); G = {}
	def j(n, t, v, d=None, pan=0.0):
		if n not in G: f = next(iter(sorted((son.K / 'sons').glob(n + '.*')) + sorted((son.K / 'bruitages').rglob(n + '.*')))); y = lire(f); p = np.abs(y).max(0); a = int(np.argmax(p > p.max() * .22)); G[n] = y[:, max(0, a - 96):] / p.max()
		y = G[n]; y = y[:, :int(d * S)] if d else y; pose(b, y, t * T, v, .001, min(.4, (d or .3) * .5), pan)
	j('claque-2', 0, .4); j('tampon', 2, .5); j('tampon', 2.5, .5); j('tampon', 3, .6); [j('photo-1', 6 + i / 3, .30, .3, .7 * (-1) ** i) for i in range(6)]
	for n in (8, 15): j('impact-fort-1', n, .8, .8); j('claque-2', n, .6)
	[j('tac', 12.1 + i * .16, .22, None, .5 * (-1) ** i) for i in range(16)]; [j('tic' if i % 2 else 'tac', 19 + i * .25, .34, None, .3 * (-1) ** i) for i in range(12)]; [j('tampon', 22 + i * .25, .55 + .05 * i) for i in range(4)]; j('impact-fort-1', 23, .85, .9); j('claque-2', 23, .6); j('pop', 24.65, .5)
	[j('tic', 26 + .1 + .05 * i + .004 * i * i, .30, None, .3 * (-1) ** i) for i in range(17)]; j('ping', 27.6, .4); j('claque-2', 31, .6); j('impact-fort-1', 31, .7, .8); j('petard-1', 31, .4); [j('tampon', 34 + i, .45) for i in range(4)]; j('impact-fort-1', 38, .7, .8); j('petard-2', 38, .35); [j('machine-ecrire-1', 40, .3, .55)]; j('tampon', 41.5, .7); j('impact-fort-1', 41.5, .5, .6)
	j('claque-2', 44, .5); j('impact-fort-1', 44, .55, .8); j('pop', 45.2, .4); [j('pop', 47.2 + .26 * i, .34, None, .3) for i in range(1, 4)]; j('claque-2', 51, .5); j('impact-fort-1', 51, .5, .8); return b * .9
son.musique, son.bruits = musique, bruits
if __name__ == '__main__': son.faire()
