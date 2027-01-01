"""Le son de « Minuit » : « Hyper Ultra Racing » (OpenGameArt), 168 temps par minute ; sa batterie démarre pile sur l'explosion. Feux d'artifice secs, clap, cloches : aucun bruit de vent."""
import os, pathlib, sys; ICI = pathlib.Path(__file__).resolve().parent; sys.path[:0] = [str(ICI.parent / x) for x in ('v5', 'v2', 'v4', 'v6')]
import numpy as np, son, son_montre
from son import S, lire, pose
from bruit import *
from son_montre import tic, metal, verre, lame, cran
T = 60 / 168.05; b_ = lambda n: n * T; M0, PH0 = 22, .05; NB = 50; son.FIN = NB * T; son.N = int(son.FIN * S); D = 'j1'; dd = dict
son.PH = [(D, 'Cinq secondes', .03, 1.62), (D, 'Le sport', b_(6) + .02, .55), (D, 'Déjà fait', b_(8), .62), (D, 'Et si', b_(10) + .04, .95, dd(k=1.14)), (D, 'Certaines chaînes', b_(13), 1.85), (D, 'Clap les crée', b_(19), 1.10),
    (D, "l'idée", b_(23), .6), (D, 'la voix', b_(25), .6), (D, 'les images', b_(27), .6), (D, 'le montage', b_(29), .6), (D, 'Et pour la nouvelle', b_(31.2), .95), (D, 'il est à moins', b_(34) - .10, 1.0, dd(k=1.05)), (D, "Jusqu'au trente", b_(38), 1.5)]
def boum(s=0, d=1.1, f=62):
    """une bombe de feu d'artifice : un coup de ventre, puis un claquement court"""
    t = np.arange(int(d * S)) / S; g = np.random.default_rng(s); y = np.sin(2 * np.pi * (f * t + 26 * (1 - np.exp(-t * 16)) / 16)) * np.exp(-t * 6.5) * 1.1; return y + passe(g.normal(0, 1, len(t)), 180, 2600) * np.exp(-t * 26) * 1.2
def crepite(s=0, d=.9, n=46):
    """le crépitement : des dizaines de petits claquements secs, jamais un souffle"""
    g = np.random.default_rng(s); y = np.zeros(int((d + .05) * S)); t = np.arange(int(.012 * S)) / S
    for k in range(n): i = int(g.uniform(0, 1) ** 1.3 * d * S); y[i:i + len(t)] += g.normal(0, 1, len(t)) * np.exp(-t * 420) * g.uniform(.25, 1) * (1 - i / (d * S) * .6)
    return passe(y, 1800, 9000) * 1.5
def horloge(s=0): t = np.arange(int(.5 * S)) / S; return sum(np.sin(2 * np.pi * f * t) * a * np.exp(-t * q) for f, a, q in ((262, .8, 7), (524, .5, 9), (659, .35, 11), (1048, .2, 15))) * .6
def musique():
    x = lire(os.environ['MUSIQUE']); b = np.zeros((2, son.N), np.float32); pose(b, x[:, max(0, int((PH0 + M0 * T - .004) * S)):int((PH0 + (M0 + NB) * T) * S)].copy(), 0, 1.0, .003, .02); t = np.arange(son.N) / S
    for a, z, g in ((9.45, 10, .9), (34.5, 35, .9)): b *= 1 - g * np.clip(np.minimum((t - b_(a)) / .02, (b_(z) - t) / .010), 0, 1).astype(np.float32)
    b[:, :int(b_(10) * S)] *= 1.25; q = int(b_(46) * S); b[:, q:] *= np.linspace(1, 0, son.N - q) ** 1.3; return b * .80
def bruits():
    b = np.zeros((2, son.N), np.float32); j = lambda y, n, v=1.0, pan=0.0: pose(b, np.array(y if np.ndim(y) == 2 else (y, y), np.float32), n * T, v * .5, .0005, .02, pan); p_ = lambda k: .6 * float(np.sin(2.1 * k))
    for k in range(5): j(boum(k, 1., 58 + 3 * k), 2 * k, 1.1); j(horloge(), 2 * k, .9); j(crepite(k, .6, 30), 2 * k + .5, .35, p_(k))
    j(grosse(.9, 3), 10, 1.7); j(boum(9, 1.4, 50), 10, 1.6); [j(crepite(20 + k, 1.0, 60), 10 + .5 * k, .45, p_(k)) for k in range(4)]; [j(tintement((1568, 2093, 2637, 3136), .05, .5), 10.2 + k, .25, p_(k)) for k in range(2)]
    for k, n in enumerate((12.5, 14, 16.5, 18, 20.5, 31, 33, 39, 41, 43.5, 45, 47)): j(boum(30 + k, .8, 60), n, .45, p_(k)); j(crepite(50 + k, .6, 30), n + .4, .25, p_(k + 1))
    [j(metal(880 + 110 * (k * 3 % 7), .3, k, 14), 16 + .5 * k, .22, p_(k)) for k in range(12)]
    for k, n in enumerate((23, 25, 27, 29)): j(clap(k), n, 1.5); j(coup(.24, 190, 52, 1., k), n, 1.1); j(metal(1175 + 196 * k, .35, k, 12), n, .4)
    j(grosse(.9, 7), 35, 1.4); j(boum(77, 1.4, 48), 35, .8); [j(crepite(80 + k, 1., 60), 36.7 + .6 * k, .4, p_(k)) for k in range(4)]; j(gong((1047, 1319, 1568, 2093), .05, 1.1), 36.7, .5); j(gong((784, 988, 1175, 1568), .05, 1.1), 42, .6); j(clap(8), 46, .9); return b * 1.05
son.musique, son.bruits = musique, bruits
if __name__ == '__main__': son.faire()
