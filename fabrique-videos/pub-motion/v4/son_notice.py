"""Le son de « La notice de montage » : « Two left socks » (OpenGameArt, licence CC0), menée à 150 temps par minute. Aucun bruit de vent."""
import os, pathlib, sys; ICI = pathlib.Path(__file__).resolve().parent; sys.path[:0] = [str(ICI.parent / 'v2'), str(ICI)]
import subprocess, numpy as np, son
from son import S, lire, pose
from bruit import *
T = .4; b_ = lambda n: n * T; TM, T0 = .44454, .25; son.FIN = 67 * T; son.N = int(son.FIN * S)
son.PH = [('w10', 'Comment', .03, 1.35), ('w10', 'Voici la notice', b_(3.6), .98), ('w10', 'Étape un', b_(6) + .02, 1.55, dict(plus=1, n=0)), ('w10', 'Étape deux', b_(10) + .02, 1.55, dict(plus=1, n=0)), ('w10', 'Étape trois', b_(14) + .02, .5), ('w10', 'parler', b_(15.2), .42, dict(de=-.08)), ('w10', 'se tromper', b_(16.15), .5), ('w10', 'recommencer', b_(17.6), .7), ('w10', 'Étape quarante', b_(21.1), .72), ('w10', 'et il manque', b_(23) + .02, 1.05), ('w10', 'Évidemment', b_(26) + .02, .8, dict(g=1.1)), ('w10', 'Maintenant', b_(28) + .02, 1.5, dict(plus=1)),
	('w10', 'Étape un', b_(32) + .02, 2.35, dict(plus=1, n=1)), ('w10', 'Étape deux', b_(38) + .02, .75, dict(n=1)), ('w10', "Il n'y a pas", b_(40) + .02, 1.55), ('w10', "L'idée", b_(44) + .01, .56), ('w10', 'La voix', b_(45.5) + .01, .56), ('w10', 'Les images', b_(47) + .01, .56), ('w10', 'La musique', b_(48.5) + .01, .58), ('w10', 'Tout se monte', b_(50) + .02, 1.15), ('w10', 'Même pas', b_(53) + .02, 1.55), ('w10', 'Et tu le paies', b_(57) + .02, 1.55), ('w10', 'Et toi', b_(62.2), 1.85, dict(plus=1))]
def musique():
	k = TM / T; p = subprocess.run(['ffmpeg', '-v', 'error', '-i', os.environ['MUSIQUE'], '-af', f'atempo={k}', '-f', 'f32le', '-ac', '2', '-ar', str(S), '-'], capture_output=True, check=True).stdout; x = np.frombuffer(p, np.float32).reshape(-1, 2).T; b = np.zeros((2, son.N), np.float32); a = int((T0 / k + 68 * T - .004) * S)
	pose(b, x[:, a:a + son.N].copy(), 0, 1.0, .003, .008); t = np.arange(son.N) / S
	for a, z, g in ((b_(22.8), b_(23.9), .7), (b_(38.6), b_(40), .92)): b *= 1 - g * np.clip(np.minimum((t - a) / .03, (z - t) / .02), 0, 1).astype(np.float32)   # la pièce manquante ; « Étape deux… » et rien ne vient
	q = int(66 * T * S); b[:, q:] *= np.linspace(1, 0, son.N - q); return b * .85
def bruits():
	b = np.zeros((2, son.N), np.float32); j = lambda y, n, v=1.0, pan=0.0: pose(b, y.copy(), n * T, v * .5, .001, .02, pan)
	j(coup(.2, 190, 70, .8), 0, .7); j(grosse(.6, 3), 3.6, 1.1)
	for n in (6, 10, 14, 16.1, 17.6, 20): j(carton(int(n), .06), n, 1.0); j(coup(.18, 180, 75, .6, int(n)), n + .5, .7)
	j(klaxon((165, 175), .28), 8.6, .55); j(klaxon((165, 175), .28), 16.6, .5); j(pop(300, .14), 23, .9); [j(toc(900 - 90 * i, .06, i), 23.2 + i * .22, .6) for i in range(4)]
	[j(coup(.2, 160 + 40 * (i % 3), 60, 1.2, i), 26 + i * .22, 1.0 - .08 * i, .5 * (-1) ** i) for i in range(8)]; j(grosse(.8, 6), 26, 1.1)
	j(clap(2), 28, .9); j(tintement((784, 1047, 1319, 1568)), 28.3, .8)
	for n in (33.7, 36.4): j(toc(620, .06), n, 1.1); j(piece(), n + .15, .9)
	j(carton(5, .06), 38, .9); [j(toc(1400, .04, i), 38.8 + i * .4, .4) for i in range(3)]; j(coup(.3, 200, 45, 1.0, 5), 40, 1.1); j(tintement((784, 988, 1175, 1568)), 40.6, .8)
	for i in range(4): j(coup(.2, 180, 60, .8, i), 44 + 1.5 * i, .9); j(tintement((988 + 130 * i, 1319 + 170 * i), .05), 44.35 + 1.5 * i, .7)
	[j(toc(700 + 110 * i, .06, i), 50 + i * .33, .8) for i in range(8)]; j(clap(6), 52.7, .9); j(ressort(260), 54.2, .7); j(coup(.25, 170, 60, .9, 8), 55.4, .8); j(coup(.3, 190, 45, 1.0, 4), 58.6, 1.1); [j(piece(), 58.9 + i * .3, .6) for i in range(3)]; j(grosse(.7, 7), 61, .9); j(clap(7), 61.5, .7); j(tintement(), 62, .6); j(clap(1), 66, .8); return b * 1.2
son.musique, son.bruits = musique, bruits
if __name__ == '__main__': son.faire()
