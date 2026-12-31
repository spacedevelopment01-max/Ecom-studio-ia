"""Le son d'une version : l'ouverture (voix gratuite, pièces d'or), puis le film tel quel. La musique du film commence plus tôt : aucune coupure entre les deux. python son_accroche.py <numéro> <sortie.wav>"""
import importlib, os, pathlib, sys; ICI = pathlib.Path(__file__).resolve().parent; sys.path[:0] = [str(ICI), str(ICI.parent / 'v6'), str(ICI.parent / 'v5'), str(ICI.parent / 'v2'), str(ICI.parent / 'v4')]
from fiches import FICHES
n = int(sys.argv[1]); FILM, IM, W, PHR, _ = FICHES[n]; R_ = pathlib.Path('/tmp/claude-0/s/262362439077/scratchpad'); os.environ.update(VOIX=str(R_ / 'vrai-clap/clap/.clap/donnees/comptes/ma-chaine/videos'), JOURNAUX=str(R_ / 'dix'), MUSIQUE=str(R_ / 'v2/mus/g' / {'palace': 'which-brand-of-mustard-shall-i-buy-0.ogg', 'demande': 'spy-running-theme-0.flac', 'montre': 'determined-pursuit-epic-orchestra-loop-0.wav'}[FILM]))
import numpy as np, son; F = importlib.import_module('son_' + FILM); import son_montre
from son import S, lire, pose
from bruit import *
from son_montre import tic, metal, cran, verre
import json
if FILM != 'palace': son.musique, son.bruits = F.musique, F.bruits
TEMPS = json.loads((ICI / 'temps.json').read_text())[str(n)]; T0, TM, M0, G0 = {'palace': (0., 60 / 140.3, 25, 1.), 'demande': (.21, 60 / 170, 48, 1.), 'montre': (.0109, .37485, 24, 1.55)}[FILM]
v_film = son.voix(); m_film, b_film = son.musique(), son.bruits(); NF = son.N; N0 = int(round(IM / 24 * S)); D_ = N0 / S   # le film, tel qu'il est
def ding(f=2217, d=1.4): t = np.arange(int(d * S)) / S; return sum(np.sin(2 * np.pi * f * k * t) * a * np.exp(-t * q) for k, a, q in ((1, 1., 3.2), (1.006, .7, 3.6), (2.02, .45, 5.5), (2.97, .38, 8), (5.43, .12, 18))) * .26
def ouverture():
    b = np.zeros((2, N0), np.float32); g = np.random.default_rng(n); j = lambda y, t, v=1., pan=0.: pose(b, np.array(y if np.ndim(y) == 2 else (y, y), np.float32), t, v * .5, .0005, .02, pan) if 0 <= t < D_ - .02 else None
    def pieces(a, z, par_s, v=.34):   # des pièces qui se cognent : de petits tintements, jamais deux pareils
        t = a
        while t < z: q = k01((t - a) / .5); j(metal(g.uniform(2300, 5200), .16, int(g.integers(1e6)), g.uniform(16, 34)), t, v * g.uniform(.35, 1.) * (.4 + .6 * q), g.uniform(-.7, .7)); t += g.exponential(1 / par_s)
    k01 = lambda x: max(0., min(1., x)); a, z = TEMPS[0], TEMPS[1]; gros = lambda t, v=1.4: (j(coup(.5, 150, 40, 1.2, n), t, v), j(ding(), t, .9))
    if n == 2:
        to = a - .10; [j(coup(.18, 190, 70, .8, k), t, .95) for k, t in enumerate(np.arange(.15, to, .32))]; gros(to, 1.8); j(coup(.4, 120, 34, 1.3, 9), to + .33, 1.2); pieces(.15, to, 9, .16); pieces(to, D_, 34)
    elif n == 4: j(coup(.3, 150, 44, .9, 1), 0, 1.); pieces(.1, z, 7, .30); gros(z); pieces(z, D_, 32)
    elif n == 8: j(ding(1760), 0, 1.1); j(coup(.3, 150, 44, .9, 1), 0, 1.); gros(z + .42, 1.6); pieces(z + .40, D_, 36)
    elif n == 6: j(coup(.3, 150, 44, .9, 1), 0, 1.); pieces(.4, D_, 26); j(coup(.5, 140, 36, 1.4, 3), z + .50, 2.0); j(metal(330, 1.1, 5, 4), z + .50, 1.3); j(metal(740, .8, 7, 6), z + .51, .8)
    elif n == 3: gros(.03, 1.6); [j(metal(620 + 90 * k, .4, k, 11), .06 + .05 * k, .4, .1 * k) for k in range(5)]; pieces(.5, D_, 30)
    elif n in (5, 10): pas = .5 if n == 5 else .4687; ta = z - .1 if n == 5 else a - .5; [j(cran(k, 900 if n == 10 else 1700), k * pas + .05, .95 if n == 10 else .7) for k in range(int(D_ / pas) + 1)]; [j(coup(.12, 220, 90, .5, k), k * pas + .05, .5) for k in range(int(D_ / pas) + 1)]; gros(ta); pieces(ta, D_, 24, .28)
    elif n == 7: j(coup(.45, 140, 38, 1.2, 2), .02, 1.5); j(ding(1319), .05, 1.0); pieces(0, a, 8, .2); gros(a + .35, 1.2); pieces(a + .3, D_, 30)
    elif n == 1: [j(tic(2300 if k % 2 else 1900, k), k * .1875, .7, .3 * (-1) ** k) for k in range(20)]; pieces(.1, a - .5, 7, .28); gros(a - .5); pieces(a - .5, D_, 32)
    elif n == 9: j(cran(3, 800), .25, 1.1); pieces(.55, D_, 24); j(coup(.4, 140, 40, 1.1, 4), .62, 1.3); j(metal(480, .7, 3, 7), .62, .7); j(cran(5, 500), z + .5, 1.2)
    return b
x = lire(os.environ['MUSIQUE']); i1 = int((T0 + M0 * TM - .004) * S); mo = np.zeros((2, N0), np.float32); assert i1 >= N0, 'la musique ne commence pas assez tôt'; pose(mo, x[:, i1 - N0:i1].copy(), 0, G0 * .86, .003, .002)
son.PH = [(W, q, t, 9, dict(plus=p, k=1.04)) for q, t, p in PHR]; son.N = N0; v_o = son.voix(); b_o = ouverture()
colle = lambda a, b: np.concatenate([a, b], 1); son.N = N0 + NF; son.voix = lambda: (colle(v_o[0], v_film[0]), v_o[1]); son.musique = lambda: colle(mo, m_film); son.bruits = lambda: colle(b_o, b_film); sys.argv = ['x', sys.argv[2]]; son.faire()
