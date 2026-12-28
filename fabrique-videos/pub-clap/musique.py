"""La musique du film de promotion de Clap, composée ici note par note (gratuite, aucun morceau repris).
  python3 musique.py <sortie.wav>
100 temps par minute, ré mineur puis fa majeur ; chaque changement d'image tombe sur un temps."""
import pathlib, sys, wave
import numpy as np
K = pathlib.Path(__file__).resolve().parent.parent / 'kit'; sys.path.insert(0, str(K / 'outils'))
from musique import Banque, Partition, jouer, reverb, R
DUREE = 33.2; N = int(DUREE * R); B = .6; D0 = .15; T = lambda k: D0 + B * k   # l'instant du temps numéro k
hz = lambda m: 440 * 2 ** ((m - 69) / 12); rng = np.random.default_rng(7)
def bus(): return np.zeros((2, N), np.float32)
def poser(b, y, t, v=1.0, pan=0.0):
    i = int(t * R); y = y if y.ndim == 2 else np.stack([y * np.cos((pan + 1) * np.pi / 4), y * np.sin((pan + 1) * np.pi / 4)]) * 1.414
    if i < 0: y = y[:, -i:]; i = 0
    n = min(y.shape[1], N - i)
    if n > 0: b[:, i:i + n] += (y[:, :n] * v).astype(np.float32)
def filtre(x, bas=None, haut=None, pente=2):
    n = x.shape[-1]; F = np.fft.rfft(x, axis=-1); f = np.fft.rfftfreq(n, 1 / R); g = np.ones_like(f)
    if haut: g = g / (1 + (f / haut) ** (2 * pente))
    if bas: g = g * (f / bas) ** (2 * pente) / (1 + (f / bas) ** (2 * pente))
    return np.fft.irfft(F * g, n, axis=-1).astype(np.float32)
def corde(m, d=1.2, clair=1.0):
    """une corde pincée : chaque harmonique s'éteint d'autant plus vite qu'elle est aiguë"""
    f = hz(m); t = np.arange(int(d * R)) / R; y = 0
    for n in range(1, int(min(28, 9000 / f)) + 1): y = y + np.sin(2 * np.pi * f * n * t + n * .7) / n ** 1.15 * np.exp(-t * (2.2 + 1.5 * n / clair))
    y *= np.minimum(1, t / .003) * np.minimum(1, (d - t) / .05); return y * .5
def nappe(notes, d, fc=900, att=.5, rel=.6, larg=.07):
    """un accord tenu, large et doux : trois voix légèrement désaccordées par note"""
    n = int((d + rel) * R); t = np.arange(n) / R; Y = np.zeros((2, n), np.float32)
    for m in notes:
        for j, de in enumerate((-larg, 0, larg)):
            f = hz(m + de); y = 0
            for h in range(1, int(min(20, 5000 / f)) + 1): y = y + np.sin(2 * np.pi * f * h * t + h * j * 1.3 + m) / h / (1 + (f * h / fc) ** 2)
            p = (j - 1) * .8; Y[0] += y * np.cos((p + 1) * np.pi / 4); Y[1] += y * np.sin((p + 1) * np.pi / 4)
    e = np.minimum(1, t / att) ** 1.5 * np.where(t > d, np.maximum(0, 1 - (t - d) / rel) ** 2, 1); return Y * e / (len(notes) * 1.6)
def basse(m, d):
    f = hz(m); t = np.arange(int(d * R)) / R; y = np.sin(2 * np.pi * f * t) + sum(np.sin(2 * np.pi * f * h * t) / h * np.exp(-t * (3 + h)) * .55 for h in range(2, 9)); return np.tanh(y * 1.1) * np.minimum(1, t / .006) * np.minimum(1, (d - t) / .04) * .6
def grosse(p=1.0):
    t = np.arange(int(.42 * R)) / R; ph = 2 * np.pi * np.cumsum(47 + 130 * np.exp(-t * 34)) / R; return (np.sin(ph) * np.exp(-t * 8.5) + filtre(rng.standard_normal(len(t)), 1500, 6000) * np.exp(-t * 220) * .25) * np.minimum(1, t / .001) * np.minimum(1, (.42 - t) / .03) * p
def frappe():
    t = np.arange(int(.32 * R)) / R; e = sum(np.where(t >= a, np.exp(-(t - a) * 95), 0) for a in (0, .011, .023)) * .5 + np.where(t >= .03, np.exp(-(t - .03) * 17), 0) * .8; return filtre(rng.standard_normal(len(t)), 900, 5200) * e
def cymb(d=.05, f=7500):
    t = np.arange(int(max(.09, d * 5) * R)) / R; return filtre(rng.standard_normal(len(t)), f) * np.exp(-t / d) * np.minimum(1, t / .001)
def boum(d=1.6):
    t = np.arange(int(d * R)) / R; ph = 2 * np.pi * np.cumsum(38 + 55 * np.exp(-t * 9)) / R; return (np.sin(ph) * np.exp(-t * 2.6) + filtre(rng.standard_normal(len(t)), 60, 900) * np.exp(-t * 7) * .5) * np.minimum(1, t / .002) * np.minimum(1, (d - t) / .1)
def montee(d, a=400, b=7000):
    """un souffle qui monte jusqu'à un point précis"""
    n = int(d * R); x = rng.standard_normal((2, n)); Y = np.zeros((2, n), np.float32); P = 12
    for i in range(P):
        c = a * (b / a) ** ((i + .5) / P); w = np.clip(1 - abs(np.linspace(0, P, n) - i - .5) / 1.2, 0, 1); Y += filtre(x, c * .6, c * 1.5) * w
    return Y * np.linspace(0, 1, n) ** 2.2
P = Partition(); bq = Banque(); sec, doux, bat, eff = bus(), bus(), bus(), bus()
for n, i, pan, v, r in (('piano', 'piano', -.1, .9, .35), ('cel', 'celesta', .25, .55, .5), ('cordes', 'cordes', 0, .55, .4), ('viole', 'violoncelle', -.25, .6, .4), ('harpe', 'harpe', .3, .5, .4), ('cuivres', 'cuivres', .1, .42, .3), ('choeur', 'choeur', 0, .30, .5), ('timb', 'timbales', 0, .8, .4)): P.piste(n, i, pan, v, r)
Dm, Bb, F, C, Gm = [50, 57, 62, 65], [46, 53, 58, 62], [53, 57, 60, 65], [48, 55, 60, 64], [43, 50, 58, 62]
# 1. la nuit (temps 0 à 5) : une nappe basse, quatre notes de célesta
poser(doux, nappe([38, 50, 57], T(5) - .0, 420, 1.0, 1.0), 0, .55)
for k, m in ((0, 81), (1.5, 77), (3, 76), (4, 74)): P.n('cel', T(k), 1.6, m, .50)
P.n('piano', T(0), 2.4, 38, .34); P.n('piano', T(3), 2.4, 45, .26)
# 2. l'ordinateur s'allume (temps 5) : l'accord s'ouvre, une pulsation entre peu à peu
poser(doux, nappe([50, 57, 62, 69, 76], 2.6, 1500, .05, 1.2), T(5), .62); P.n('harpe', T(5), 1.5, 62, .5); P.n('harpe', T(5) + .07, 1.5, 69, .5); P.n('harpe', T(5) + .14, 1.8, 74, .55)
suite = [(5, Dm), (7, Dm), (9, Bb), (11, Bb), (13, F), (15, C), (17, Dm), (18.5, Bb)]
for (k, A), (k2, _) in zip(suite, suite[1:] + [(20, None)]):
    if k >= 7: poser(doux, nappe([A[0] + 12] + A[1:], (k2 - k) * B, 800 + 60 * k, .12, .5), T(k), .40)
    for j in range(int((k2 - k) * 4)):
        t = T(k) + j * B / 4 * 1.0; n = [A[1], A[2], A[3], A[2] + 12 if j % 8 == 3 else A[2]][j % 4] + 12; force = .10 + .22 * min(1, max(0, (k + j / 4 - 5) / 9)); poser(sec, corde(n, .7, .8 + .5 * min(1, k / 14)), t, force, -.35 if j % 2 else .35)
    if k >= 9:
        for j in range(int((k2 - k) * 2)): poser(sec, basse(A[0] - 12 if A[0] - 12 >= 31 else A[0], B / 2 * .9), T(k) + j * B / 2, .20 + .02 * (k - 9))
for k in np.arange(10, 18.6, 1): poser(bat, grosse(), T(k), .30 + .03 * (k - 10))
for k in np.arange(12, 18.6, .5): poser(bat, cymb(.03), T(k) + B / 4, .05, .3)
# 3. la voix de la vidéo (temps 18,5 à 24) : tout se retire, il reste un souffle de mystère
poser(doux, nappe([38, 45, 53, 57], 3.4, 520, .4, .5), T(18.5), .55); P.n('viole', T(19.5), 2.6, 50, .40); P.n('cel', T(20.5), 1.6, 77, .36); P.n('cel', T(22), 1.6, 76, .34)
# 4. le montage des calques (temps 24 à 28) : un accord par calque, de plus en plus haut ; puis un silence d'un temps
ech = [50, 53, 57, 62, 65, 69]
for i, m in enumerate(ech):
    t = T(25) + i * B / 2; poser(sec, corde(m, 1.0, 1.6), t, .55); poser(sec, corde(m + 12, 1.0, 1.4), t, .42, .3); P.n('timb', t, .5, 38 + (i % 2) * 7, .42 + .07 * i); P.n('cordes', t, B * .45, m + 12, .45 + .06 * i); poser(bat, grosse(), t, .40 + .07 * i)
poser(doux, nappe([45, 57, 62, 64], 2.35, 1300, 1.4, .06), T(24), .55); poser(eff, montee(T(28) - T(25)), T(25), .16)
poser(eff, boum(1.2), T(28), .75); poser(bat, frappe(), T(28), .6); poser(eff, montee(.58, 900, 9000), T(28) + .02, .22)
# 5. les vidéos (temps 29 à 37) : la batterie, la basse, les cuivres
gr = [(29, Dm), (31, Bb), (33, F), (35, C)]; duck = np.ones(N, np.float32)
poser(eff, boum(1.8), T(29), .8); t_ = np.arange(int(2.2 * R)) / R; poser(eff, filtre(rng.standard_normal((2, len(t_))), 3500) * np.exp(-t_ * 1.9), T(29), .15)
for k, A in gr:
    poser(doux, nappe([a + 12 for a in A], 2 * B, 2600, .02, .25), T(k), .62)
    for m in A[1:]: P.n('cuivres', T(k), B * .9, m + 12, .62); P.n('cuivres', T(k) + B * 1.5, B * .4, m + 12, .5); P.n('cordes', T(k), 2 * B, m + 24, .5)
    for j in range(8):
        t = T(k) + j * B / 4; poser(sec, basse(A[0] - 12 if A[0] > 45 else A[0], B / 4 * .92), t, .50 if j % 4 else .30); poser(sec, corde([A[1], A[2], A[3], A[2]][j % 4] + 24, .5, 1.6), t, .26, .45 if j % 2 else -.45)
for k in range(29, 37):
    poser(bat, grosse(), T(k), .95); i = int(T(k) * R); w = int(.26 * R); duck[i:i + w] = np.minimum(duck[i:i + w], .35 + .65 * np.linspace(0, 1, w) ** 1.5)
    if k % 2 == 0: poser(bat, frappe(), T(k), .62)
    for j in (0, 1, 2, 3): poser(bat, cymb(.10 if j == 2 else .028), T(k) + j * B / 4, .15 if j == 2 else .09, .3)
poser(bat, grosse(), T(36) + B * .75, .6)
for j in range(1, 6): poser(bat, cymb(.16, 6000), T(29 + .75 * j), .16, .5 if j % 2 else -.5); poser(bat, frappe(), T(29 + .75 * j), .22)   # un accent sur chaque changement de vidéo
# 6. le matin (temps 37 à 44) : le piano, chaud et simple
poser(doux, nappe([53, 60, 65, 69], 2.3, 900, .25, .6), T(37), .42); poser(doux, nappe([46, 58, 62, 65], 1.0, 900, .2, .4), T(41), .40); poser(doux, nappe([48, 60, 64, 67], .9, 1100, .2, .4), T(42.75), .42)
for k, m, d, f in ((37, 53, 3, .5), (37, 77, 1.6, .52), (37.5, 72, 1, .42), (38, 69, 1, .42), (38.5, 72, 1, .42), (39, 76, 2, .5), (40, 72, 1, .42), (40.5, 69, 1, .4), (41, 46, 3, .48), (41, 74, 1.4, .52), (41.5, 70, 1, .42), (42, 65, 1, .42), (42.75, 48, 2, .48), (42.75, 72, 1.2, .5), (43.25, 76, 1, .46)): P.n('piano', T(k), d * B, m, f)
P.n('viole', T(37), 4 * B, 57, .34); P.n('viole', T(41), 1.7 * B, 58, .34); P.n('viole', T(42.75), 1.2 * B, 60, .36)
# 7. le clap (temps 45) et la signature : trois accords clairs, le dernier reste
for k, A, d in ((45, [41, 53, 57, 60, 65, 69], 2.5), (47.5, [46, 53, 58, 62, 65, 74], 1.5), (49, [41, 53, 57, 60, 65, 77], 5.6)):
    poser(doux, nappe(A, d * B - .05 if k < 49 else 2.5, 1700, .02, .3 if k < 49 else 1.0), T(k), .55); poser(bat, grosse(), T(k), .8); poser(sec, basse(A[0] - (12 if A[0] > 42 else 0), min(d * B, 1.3)), T(k), .42)
    for i, m in enumerate(A[1:]): P.n('piano', T(k) + i * .012, d * B, m, .60); P.n('cordes', T(k), d * B * .95, m + 12, .42)
    poser(eff, filtre(rng.standard_normal((2, int(1.4 * R))), 4500) * np.exp(-np.arange(int(1.4 * R)) / R * 3), T(k), .07)
for i, m in enumerate((77, 81, 84, 89)): P.n('cel', T(49) + .15 * i, 2.4, m, .55)
inst = jouer(P, bq, DUREE)[:, :N]
mix = doux * duck * .75 + reverb(doux)[:, :N] * duck * .25 + sec * (.4 + .6 * duck) * .85 + reverb(sec)[:, :N] * .30 + inst * .95 * (.5 + .5 * duck) + bat * .85 + reverb(bat)[:, :N] * .06 + eff
mix = filtre(mix, 28); fin = np.ones(N, np.float32); q = int(1.5 * R); fin[-q:] = np.linspace(1, 0, q) ** 1.5; mix *= fin; mix = np.tanh(mix * 1.0 / max(.3, np.percentile(np.abs(mix), 99.9)) * .9) * .85
with wave.open(sys.argv[1], 'wb') as w: w.setnchannels(2); w.setsampwidth(2); w.setframerate(R); w.writeframes((np.clip(mix, -1, 1).T * 32767).astype('<i2').tobytes())
e = [round(float(20 * np.log10(np.sqrt((mix[:, int(s * R):int((s + 1) * R)] ** 2).mean()) + 1e-6)), 1) for s in range(int(DUREE))]; print('niveau par seconde', e)
