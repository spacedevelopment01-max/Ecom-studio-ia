#!/usr/bin/env python3
"""Fabrique les sons d'ambiance du style « peur » (gratuit, sans rien télécharger), comme outils/sons.py :
  python3 outils/ambiances.py moteur/public/sons   -> vent.wav et vagues.wav (24 s chacun, en boucle sans couture)
<PlanPeur ambiance="vent" | "vagues"> les joue en fond, sans recommencer d'un plan à l'autre.
"""
import numpy as np, wave, sys, os
R = 44100; D = 24
if len(sys.argv) < 2: print(__doc__); sys.exit(1)
out = sys.argv[1]; os.makedirs(out, exist_ok=True)
rng = np.random.default_rng(7); n = R * D; t = np.arange(n) / R
def save(nom, x, vol):
    x = x / (np.max(np.abs(x)) or 1) * vol
    w = wave.open(f'{out}/{nom}.wav', 'wb'); w.setnchannels(1); w.setsampwidth(2); w.setframerate(R); w.writeframes((x * 32767).astype(np.int16).tobytes()); w.close()
def filtre(x, bas, haut):  # passe-bande par FFT (la FFT est circulaire : la boucle reste parfaite)
    X = np.fft.rfft(x); f = np.fft.rfftfreq(len(x), 1 / R); X[(f < bas) | (f > haut)] = 0; return np.fft.irfft(X, len(x))
def lent(periodes, graine):  # une enveloppe lente et périodique sur D secondes (donc en boucle)
    r = np.random.default_rng(graine); e = np.zeros(n)
    for p in periodes: e += r.uniform(0.5, 1) * np.sin(2 * np.pi * t * p / D + r.uniform(0, 6.28))
    return (e - e.min()) / (e.max() - e.min())
# le vent : un souffle grave qui enfle et retombe, avec un sifflement par rafales
souffle = filtre(rng.standard_normal(n), 60, 700) * (0.35 + 0.65 * lent([2, 3, 5], 1))
sifflet = filtre(rng.standard_normal(n), 900, 1500) * lent([3, 7, 11], 2) ** 3 * 0.35
save('vent', souffle + sifflet, 0.7)
# les vagues : une houle toutes les 6 s environ (4 vagues en 24 s), qui se brise en écume
houle = (0.5 - 0.5 * np.cos(2 * np.pi * t * 4 / D)) ** 2
mer = filtre(rng.standard_normal(n), 80, 2500) * (0.15 + 0.85 * houle) + filtre(rng.standard_normal(n), 40, 160) * 0.5
save('vagues', mer, 0.7)
print('Ambiances : vent.wav, vagues.wav')
