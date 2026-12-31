"""Le son de « La montre » : « Determined Pursuit » (OpenGameArt, licence CC0), 160 temps par minute. Que des sons secs : aucun bruit de vent."""
import os, pathlib, sys; ICI = pathlib.Path(__file__).resolve().parent; sys.path[:0] = [str(ICI.parent / 'v2'), str(ICI.parent / 'v4')]
import numpy as np, son
from son import S, lire, pose
from bruit import *
T = .375; b_ = lambda n: n * T; TM, T0 = .37485, .0109; son.FIN = 79 * T; son.N = int(son.FIN * S); D = 'w11'
son.PH = [(D, 'Ton dernier montage', .12, 1.95), (D, 'Couper', b_(6) + .04, .62), (D, 'Caler', b_(9) + .06, .62), (D, 'Recommencer', b_(12) + .05, .86), (D, 'Et si on', b_(15) + .02, 1.10), (D, 'Ces heures', b_(24.6), .80), (D, 'Clap les fait', b_(30.2), 1.25), (D, 'Tu choisis un thème', b_(36) + .06, 1.10), (D, 'Tu choisis un style', b_(40) + .06, 1.10), (D, "L'idée", b_(44) + .05, .70), (D, 'La voix', b_(47) + .05, .70), (D, 'Les images', b_(50) + .04, .80), (D, 'La musique', b_(53) + .05, .75), (D, 'Ta vidéo', b_(56.6), 1.10), (D, 'Tu le paies', b_(62) + .10, 1.60), (D, 'Et tes heures', b_(67) + .05, .85), (D, 'tu les gardes', b_(69.6), .95), (D, 'Toi,', b_(72.9), 1.10, dict(plus=1))]
def tic(f=2600, s=0, d=.03):
    """le battement d'une montre : deux petits chocs de métal, secs"""
    t = np.arange(int(d * S)) / S; g = np.random.default_rng(s); y = (np.sin(2 * np.pi * f * t) + .6 * np.sin(2 * np.pi * f * 1.73 * t)) * np.exp(-t * 190) + g.normal(0, .5, len(t)) * np.exp(-t * 700); return y * .30
def metal(f=900, d=.5, s=0, a=9):
    """une pièce de métal qui tinte : des partiels qui ne sont pas des multiples"""
    t = np.arange(int(d * S)) / S; g = np.random.default_rng(s); return sum(np.sin(2 * np.pi * f * k * (1 + g.normal(0, .004)) * t) * v * np.exp(-t * a * (1 + .5 * i)) for i, (k, v) in enumerate(((1, 1), (2.76, .6), (5.40, .35), (8.93, .2)))) * .22 + g.normal(0, .35, len(t)) * np.exp(-t * 500) * .4
def verre(d=1.7, s=4):
    """le verre qui éclate : une claque sèche, puis une pluie d'éclats qui tintent"""
    n = int(d * S); g = np.random.default_rng(s); t = np.arange(n) / S; y = passe(g.normal(0, 1, n), 1800, 14000) * np.exp(-t * 26) * 1.1 + passe(g.normal(0, 1, n), 120, 700) * np.exp(-t * 38) * .8
    for _ in range(90):
        i = int(g.exponential(.30) * S); m = int(.22 * S)
        if i + m < n: q = np.arange(m) / S; f = g.uniform(2300, 9000); y[i:i + m] += np.sin(2 * np.pi * f * q) * np.exp(-q * g.uniform(24, 70)) * g.uniform(.05, .26)
    return y * .55
def lame(s=0):
    """une lame qui tranche du métal : un éclair aigu, très court"""
    t = np.arange(int(.22 * S)) / S; g = np.random.default_rng(s); return (np.sin(2 * np.pi * (5200 - 5200 * t) * t) * .5 + np.sin(2 * np.pi * 3170 * t) * .4) * np.exp(-t * 26) * .5 + passe(g.normal(0, 1, len(t)), 3000, 12000) * np.exp(-t * 90) * .5
def cran(s=0, f=1500): y = np.array((metal(f, .10, s, 40),) * 2); k = np.atleast_2d(coup(.10, 260, 90, .5, s)); n = min(y.shape[1], k.shape[1]); y[:, :n] += k[:, :n] * .5; return y
def musique():
    x = lire(os.environ['MUSIQUE']); b = np.zeros((2, son.N), np.float32); m = lambda n0, z: x[:, max(0, int((T0 + n0 * TM - .004) * S)):int((T0 + z * TM) * S)].copy()
    pose(b, m(24, 42), 0, 1.55, .003, .02)   # les cordes tendues, puis plus rien : le temps s'arrête
    c = m(42, 48); n = c.shape[1]; F = np.fft.rfft(c, axis=1); f = np.fft.rfftfreq(n, 1 / S); c = np.fft.irfft(F / (1 + (f / 260) ** 2), n, axis=1).astype(np.float32); pose(b, c, b_(18), 1.25, .15, .01)
    pose(b, m(48, 103.2), b_(24) - .004, 1.0, .003, .01); t = np.arange(son.N) / S
    for a, z, g in ((b_(23.4), b_(24), .95), (b_(34.5), b_(35), .8), (b_(62.4), b_(62.95), .6)): b *= 1 - g * np.clip(np.minimum((t - a) / .03, (z - t) / .012), 0, 1).astype(np.float32)
    q = int(b_(76) * S); b[:, q:] *= np.linspace(1, 0, son.N - q) ** 1.3; return b * .86
def bruits():
    b = np.zeros((2, son.N), np.float32); j = lambda y, n, v=1.0, pan=0.0: pose(b, np.array(y if np.ndim(y) == 2 else (y, y), np.float32), n * T, v * .5, .0005, .02, pan)
    j(coup(.3, 150, 45, .6, 1), 0, .9); n = 0.; i = 0
    while n < 6: j(tic(2500 if i % 2 else 2050, i), n, .85, .35 * (-1) ** i); n += .5 - .33 * n / 6; i += 1
    for k, a in enumerate((6.35, 6.95, 7.55, 8.15, 8.65)): j(lame(k), a, 1.1, -.5 + .25 * k); j(metal(1700 + 260 * k, .3, k, 14), a + .06, .6, -.5 + .25 * k)
    j(coup(.18, 200, 70, .8, 2), 9, .9); j(metal(520, .35, 3, 14), 10, 1.0); j(metal(480, .35, 4, 14), 11, 1.0); j(coup(.24, 220, 60, 1., 5), 11.1, 1.1); j(cran(1), 11.12, 1.2); [j(cran(k, 1900), 11.3 + .16 * k, .5) for k in range(4)]
    for k in range(20): j(tic(2100 + 60 * k, k), 12.05 + 3.1 * (k / 20) ** .8, .7, .4 * (-1) ** k)
    j(coup(.2, 170, 50, .7, 3), 12, .8); j(tic(1900, 1, .05), 16, 1.6, -.2); j(tic(1500, 2, .05), 17, 1.6, .2); j(verre(), 18, 1.5); j(coup(.5, 130, 34, 1., 7), 18, 1.4); [j(metal(3400 + 700 * al, .9, k, 5), 19 + .85 * k, .28, -.6 + .3 * k) for k, al in enumerate((0, 1.4, .6, 2.1, 1.1))]
    j(grosse(1., 3), 24, 1.5); j(metal(180, 1.2, 9, 3.4), 24, 1.1); [j(metal(700 + 130 * (k % 5), .4, k, 12), 24.6 + .42 * k, .55, .6 * (-1) ** k) for k in range(13)]; [j(cran(k, 1200 + 70 * k), 30.9 + .184 * k, .8, .5 * (-1) ** k) for k in range(15)]
    j(clap(3), 35, 1.5); j(coup(.4, 190, 42, 1.2, 8), 35, 1.5); j(metal(640, .8, 5, 6), 35, .8)
    for o in (36.35, 37.2, 38.05): [j(cran(k, 1700), o + .10 * k, .55 + .12 * k) for k in range(4)]
    j(metal(1320, .9, 6, 6), 38.45, .9); j(coup(.2, 180, 60, .8, 9), 36, .8)
    for o in (40.25, 41.1, 41.95): j(coup(.14, 210, 90, .6, 3), o, .8); j(metal(880, .25, 7, 18), o + .3, .6)
    j(cran(9, 900), 42.5, 1.3); j(coup(.24, 170, 50, 1., 4), 42.5, 1.0)
    for k, (o, f) in enumerate(((44, 988), (47, 1109), (50, 1245), (53, 1319))): j(coup(.26, 180, 48, .9, k), o, 1.1); j(metal(f, .5, k, 9), o, .5)
    j(tic(3200, 3), 44.42, 1.6); j(metal(2093, .9, 3, 5), 44.46, .7); [j(pop(300 - 40 * k, .14), 47 + c, .9) for k, c in enumerate((.12, .9, 1.75, 2.4))]; [(j(cran(k, 1500), c, 1.1), j(cran(k + 4, 2100), c + .14, .8)) for k, c in enumerate((50.1, 50.9, 51.9))]
    [j(metal(f, .55, k, 7), 53 + .25 * k, .55, -.4 + .07 * k) for k, f in enumerate((1319, 1568, 1976, 2349, 1976, 2637, 2349, 1976, 1568, 1976, 2637, 3136))]
    j(grosse(.9, 5), 56, 1.2); j(gong((784, 988, 1175, 1568), .09, 1.1), 56, .8); [j(metal(1175 + 98 * k, .35, k, 12), 57 + .8 * k, .35, .6 * (-1) ** k) for k in range(6)]
    j(coup(.7, 120, 30, 1.5, 11), 62.95, 2.0); j(metal(150, 1.4, 12, 3.2), 62.95, 1.4); j(metal(1046, 1., 2, 6), 63.0, .7); j(cran(3, 700), 65.6, .7)
    [j(cran(k, 1500 + 60 * k), 67.35 + .14 * k, .6, -.4 + .08 * k) for k in range(12)]; [j(coup(.18, 190 + 12 * k, 55, .8, k), 70.35 + .28 * k, .9) for k in range(4)]; [j(tic(2500 if k % 2 else 2050, k, .04), 69 + k, .9, .25 * (-1) ** k) for k in range(10)]; j(metal(523, 1.4, 8, 3), 76, 1.0); j(gong((1046, 1568), .10, .8), 76, .5); return b * 1.1
son.musique, son.bruits = musique, bruits
if __name__ == '__main__': son.faire()
