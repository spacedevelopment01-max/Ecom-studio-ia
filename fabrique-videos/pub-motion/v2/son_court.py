"""Le son de la pub courte (27,73 s), avec les outils de la grande : `python son_court.py <sortie.wav> [<donnees-son-court.js>]` (mêmes variables que son.py).
La musique frappe dès la première image ; elle se coupe net sur « Stop ! » et repart au clic. Toujours aucun bruit de vent."""
import numpy as np, os, son
from son import S, lire, pose
son.FIN = 832 / 30; son.N = int(son.FIN * S)
son.PH = [('v3', 'Faire une vidéo', .04, .80), ('v3', 'normalement', .88, .58), ('v3', "c'est ça", 1.56, .9, dict(k=.95, g=1.1)), ('v3', "L'idée", 3.02, .62), ('v3', 'Le texte', 3.77, .62), ('v3', 'La voix', 4.52, .62), ('v3', 'Les images', 5.27, .64), ('v3', 'La musique', 6.02, .64), ('v3', 'Le montage', 6.77, .66), ('v3', 'Les sous-titres', 7.52, .7), ('v3', 'Et demain', 8.27, .6), ('v3', 'tu recommences', 8.91, .8), ('v3', 'Stop', 9.79, .62, dict(k=.88, g=1.15)),
	('v3b', 'Avec Clap', 10.53, .56), ('v3b', "c'est ça", 11.12, .7, dict(k=.95, g=1.1)), ('v3b', 'Tu choisis', 12.03, .5), ('v3b', 'et il fait tout', 12.56, .9), ('v3b', 'Une vidéo', 13.53, .66), ('v3b', 'Puis une', 14.27, .68), ('v3b', 'Et encore', 15.02, .68), ('v3b', 'Et encore', 15.77, .68, dict(n=1)), ('v3b', 'Des histoires', 16.52, .95), ('v3b', 'Des jeux', 17.65, .9, dict(k=.98)), ('v3b', 'Des frissons', 18.82, 1.2, dict(k=.95)), ('v2', 'Et tu le paies', 20.27, 1.4, dict(k=1.02, g=1.25)), ('v2', 'Clap', 22.52, .5), ('v2', 'Tes vidéos se font', 23.08, 1.3), ('v2c', 'Alors', 25.56, 1.9, dict(plus=1))]
def musique():
	x = lire(os.environ['MUSIQUE']); b = np.zeros((2, son.N), np.float32); D1, D2 = son.D1, son.D2
	def m(de, a, z, v=1.0, f=.006): i = int((de - .006 * (a > 0)) * S); pose(b, x[:, i:int((de + z - a) * S)], max(0, a - .006), v, .004, f)
	m(D1, 0, 1.36); m(D1 + 1.5, 1.5, 9.75, 1, .004); m(D2 - 1.5, 10.5, 11.90, .95); m(D2, 12, 22.5); m(D1, 22.5, 27); q = x[:, int((D2 + 22.5) * S):int((D2 + 23.25) * S)]; pose(b, q * np.exp(-3.4 * np.arange(q.shape[1]) / S), 27, 1, .003, .25); return b
def bruits():
	b = np.zeros((2, son.N), np.float32); G = {}
	def j(n, t, v, d=None, pan=0.0):
		if n not in G: f = next(iter(sorted((son.K / 'sons').glob(n + '.*')) + sorted((son.K / 'bruitages').rglob(n + '.*')))); y = lire(f); p = np.abs(y).max(0); a = int(np.argmax(p > p.max() * .22)); G[n] = y[:, max(0, a - 96):] / p.max()
		y = G[n]; y = y[:, :int(d * S)] if d else y; pose(b, y, t, v, .001, min(.4, (d or .3) * .5), pan)
	j('impact-fort-1', 0, .5); [j('tic', .1875 * i, .16, None, .4 * (-1) ** i) for i in range(1, 7)]; j('claque-2', 1.5, .5); j('impact-fort-1', 1.5, .6); [j('tampon', 1.6 + i * .1875, .34, None, .5 * (-1) ** i) for i in range(7)]
	for i in range(7): j('impact-sourd-1', 3 + i * .75, .55, .5); j('tampon', 3 + i * .75, .42 + .03 * i)   # les sept tâches s'écrasent sur la tête, de plus en plus fort
	[j('tampon', 9.0 + i * .085, .5 - .02 * i, None, .6 * (-1) ** i) for i in range(8)]; j('claque-2', 9.75, .6); j('impact-fort-1', 9.75, .8, .5)
	j('interrupteur-1', 11.92, .7, .3); j('impact-fort-1', 12, .8); j('petard-1', 12, .5); j('cymbale-2', 12, .3, 1.5); [j('bulle-s11', 12.06 + i * .07, .22, None, .4 * (-1) ** i) for i in range(7)]; j('ping', 12.56, .4); j('petard-2', 12.56, .3)
	j('pop', 13.5, .5); j('pop', 14.25, .5, None, .3); j('claque-2', 15, .4); [j('pop', 15 + .055 * i, .14, None, .6 * np.sin(i * 2.2)) for i in range(12)]; j('claque-2', 15.75, .5); j('impact-fort-1', 15.75, .5); [j('pop', 15.75 + .04 * i, .14, None, .6 * np.sin(i * 2.7)) for i in range(17)]
	[j('bulle-s19', 17.8 + i * .1, .26, None, (i - 1) * .5) for i in range(3)]; j('tonnerre-1', 18.85, .42, 1.5); j('piece-tombe-1', 21.30, .40); j('pieces-1', 21.35, .40, 1.1)
	j('impact-fort-1', 22.5, .6); j('claque-2', 22.5, .55); j('cymbale-2', 22.5, .26, 1.5); j('pop', 24.86, .36); j('impact-fort-1', 27, .42); j('cymbale-2', 27, .26, .7); return b
son.musique, son.bruits = musique, bruits
if __name__ == '__main__': son.faire()
