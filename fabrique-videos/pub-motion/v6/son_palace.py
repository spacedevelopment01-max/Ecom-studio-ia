"""Le son du « Palace » : « Which Brand of Mustard Shall I Buy » (OpenGameArt, licence CC0), 140 temps par minute. Une vraie sonnette de comptoir, du marbre, du laiton, du cristal : aucun bruit de vent."""
import os, pathlib, sys; ICI = pathlib.Path(__file__).resolve().parent; sys.path[:0] = [str(ICI.parent / 'v5'), str(ICI.parent / 'v2'), str(ICI.parent / 'v4')]
import numpy as np, son, son_montre
from son import S, lire, pose
from bruit import *
from son_montre import tic, metal, verre, lame, cran
T = 60 / 140.3; b_ = lambda n: n * T; TM, T0 = T, 0.; M0 = 25; son.FIN = 70 * T; son.N = int(son.FIN * S); D = 'w13'; dd = dict
son.PH = [(D, 'Tu montes encore', .10, 1.40), (D, 'Au palace', b_(3.55), 1.40, dd(plus=1)), (D, 'et tout arrive', b_(8.3), .55), (D, 'Le thème', b_(18.2), 1.60, dd(plus=1)), (D, 'Le style aussi', b_(24.4), .70), ('w14', 'Et en cuisine', b_(27.15), 1.80, dd(plus=1)), (D, 'Le texte', b_(31.9), .65), (D, 'La voix', b_(35.4), .55), (D, 'Les images', b_(38.9), .60), (D, 'Le montage', b_(42.4), .55), (D, 'Ta vidéo', b_(46.3), .85), (D, 'La note', b_(50.8), .45), (D, 'Tu ne la paies', b_(52.1), 1.0), (D, 'Et toi', b_(56.1), 1.45, dd(plus=2)), (D, 'Alors', b_(65.4), .90, dd(plus=1))]
def ding(f=2217, d=2.2, v=1.):
    """la sonnette de comptoir : un coup sec, deux notes très proches qui battent, une longue résonance claire"""
    t = np.arange(int(d * S)) / S; g = np.random.default_rng(3); y = sum(np.sin(2 * np.pi * f * k * t) * a * np.exp(-t * q) for k, a, q in ((1, 1., 2.6), (1.006, .7, 2.9), (2.02, .45, 4.6), (2.97, .38, 6.5), (4.2, .2, 11), (5.43, .12, 16))) * .26; return (y + g.normal(0, .5, len(t)) * np.exp(-t * 900) * .5) * v
def marbre(s=0, f=420):
    """une dalle de marbre qui se pose : un choc court, dur, sans résonance"""
    t = np.arange(int(.12 * S)) / S; g = np.random.default_rng(s); return passe(g.normal(0, 1, len(t)), f * .6, f * 6) * np.exp(-t * 75) * .55 + np.sin(2 * np.pi * f * t) * np.exp(-t * 60) * .3
def goutte(f=900): t = np.arange(int(.12 * S)) / S; return np.sin(2 * np.pi * (f + 900 * t / .12) * t) * np.exp(-t * 32) * .5
def musique():
    x = lire(os.environ['MUSIQUE']); b = np.zeros((2, son.N), np.float32); pose(b, x[:, max(0, int((T0 + M0 * TM - .004) * S)):int((T0 + (M0 + 70) * TM) * S)].copy(), 0, 1.0, .003, .02); t = np.arange(son.N) / S
    for a, z, g in ((6.3, 7, .95), (17.6, 18, .7), (30.4, 31, .92), (45.4, 45.75, .85), (53.0, 53.5, .92), (59.6, 60, .8)): b *= 1 - g * np.clip(np.minimum((t - b_(a)) / .02, (b_(z) - t) / .010), 0, 1).astype(np.float32)
    q = int(b_(66) * S); b[:, q:] *= np.linspace(1, 0, son.N - q) ** 1.3; return b * .86
def bruits():
    b = np.zeros((2, son.N), np.float32); j = lambda y, n, v=1.0, pan=0.0: pose(b, np.array(y if np.ndim(y) == 2 else (y, y), np.float32), n * T, v * .5, .0005, .02, pan); p_ = lambda k: .6 * float(np.sin(2.1 * k))
    j(coup(.35, 160, 44, .8, 1), 0, 1.0); [j(tic(2300, k), .5 + k, .55, .3 * (-1) ** k) for k in range(6)]; j(ding(), 7, 2.1); j(grosse(.8, 2), 7, 1.3)
    # le palace se construit : les dalles, les colonnes, les arches, la couronne, le lustre
    g = np.random.default_rng(1)
    for k in range(46): x = 7.2 + 4.6 * (k / 46) ** .85; j(marbre(k, 330 + 26 * (k % 11)), x, .55 + .25 * g.random(), .7 * (-1) ** k * g.random())
    for k in range(12): j(coup(.26, 150 + 9 * (k % 5), 44, .9, k), 11.25 + .16 * k, .85, p_(k)); j(marbre(60 + k, 210), 11.25 + .16 * k, .7, p_(k))
    for k in range(12): j(metal(440 + 55 * (k * 5 % 12), .35, k, 12), 12.85 + .14 * k, .5, p_(k + 3))
    j(coup(.5, 140, 36, 1.2, 9), 14.9, 1.4); [j(ding(1568 + 196 * (k * 3 % 8), .9), 14.6 + .20 * k, .20, p_(k)) for k in range(16)]; [j(verre(.7, k) * .35, 14.5 + .45 * k, .6) for k in range(4)]
    # le mur des clés : elles tintent au passage, une se décroche
    for k in range(20): j(metal(1500 + 170 * (k * 7 % 9), .22, k, 22), 18.15 + .17 * k, .42, -.7 + 1.4 * k / 20)
    j(cran(3, 1200), 21.5, 1.1); [j(metal(1250 + 240 * (k % 4), .3, k, 14), 21.7 + .21 * k, .55, p_(k)) for k in range(7)]; j(ding(1760, 1.0), 23., .55)
    # les portes : le loquet, l'ouverture, le passage
    for k, n in enumerate((25.9, 27.6, 29.3)): j(cran(k, 700), n - .12, 1.0); j(coup(.24, 170, 60, .9, k), n, 1.2); j(marbre(80 + k, 260), n + .85, 1.0); j(metal(392 + 98 * k, .5, k, 9), n, .55)
    j(coup(.4, 150, 42, 1.1, 5), 30.35, 1.4); j(gong((784, 988, 1175, 1568), .05, .9), 30.4, .6)
    # les quatre cloches d'argent
    for k, f in enumerate((1397, 1568, 1760, 2093)): n = 31 + 3.5 * k; j(ding(f, 1.6), n + .55, 1.05); j(coup(.24, 170, 50, .9, k), n + .55, 1.1); j(metal(620 + 60 * k, .7, k, 7), n + .55, .5)
    [j(carton(k), 31.95 + .10 * k, .8, p_(k)) for k in range(11)]; [j(pop(240 + 50 * (k * 3 % 7), .11), 35.4 + .20 * k, .55, p_(k)) for k in range(12)]; [j(clap(k), 38.95 + .13 * k, .42, p_(k)) for k in range(9)]; [j(cran(k, 1500), 42.3 + .13 * k, .45, p_(k)) for k in range(18)]
    # la vidéo est servie
    j(tambour(.32 * 1.0, 1), 45.0, .8); j(ding(2217, 2.0), 45.75, 1.8); j(grosse(.9, 5), 45.75, 1.5); j(gong((784, 988, 1175, 1568, 1976), .06, 1.2), 45.9, .9); [j(ding(1760 + 220 * (k * 3 % 7), .7), 46.4 + .42 * k, .20, p_(k)) for k in range(9)]
    # l'addition : le plateau glisse, le tampon tombe
    j(metal(880, .8, 3, 6), 51.4, .6); j(marbre(5, 300), 51.4, .9); j(coup(.6, 130, 32, 1.5, 11), 53.5, 2.1); j(marbre(9, 160), 53.5, 1.6); j(clap(4), 53.5, .9); j(metal(520, .9, 6, 6), 53.55, .7)
    # la piscine : trois gouttes, une petite cloche
    [j(goutte(700 + 180 * (k % 3)), 56.2 + .62 * k, .7, p_(k)) for k in range(6)]; j(ding(1319, 1.6), 56, .6); j(metal(990, .4, 2, 12), 56.5, .5)
    # la façade : les fenêtres s'allument, puis les quatre lettres
    j(coup(.4, 150, 40, 1., 1), 60, 1.3); [j(tic(1900 + 70 * k, k), 60.3 + .125 * k, .6, p_(k)) for k in range(12)]
    for k in range(4): j(coup(.26, 200 + 15 * k, 48, 1.1, k), 62.6 + .5 * k, 1.3); j(ding((1047, 1319, 1568, 2093)[k], 1.1), 62.6 + .5 * k, .7); j(cran(k, 2200), 62.7 + .5 * k, .5)
    j(ding(2217, 2.2), 67.6, 1.5); return b * 1.1
son.musique, son.bruits = musique, bruits
if __name__ == '__main__': son.faire()
