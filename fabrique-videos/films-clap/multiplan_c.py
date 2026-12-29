"""Les courbes de mouvement, partagées par la 3D et par les couches."""
import math
import numpy as np
borne = lambda u: max(0.0, min(1.0, u)); lisse = lambda u: (lambda x: x * x * x * (x * (x * 6 - 15) + 10))(borne(u)); sortie = lambda u, p=3: 1 - (1 - borne(u)) ** p; mel = lambda a, b, k: a + (b - a) * k
def cles(t, C):
    """des clés [(temps, valeur)…] reliées en douceur ; valeur = nombre ou suite de nombres"""
    if t <= C[0][0]: return np.array(C[0][1], float) if isinstance(C[0][1], (tuple, list)) else C[0][1]
    for (a, u), (b, v) in zip(C, C[1:]):
        if t <= b: k = lisse((t - a) / max(1e-6, b - a)); return np.array(u, float) * (1 - k) + np.array(v, float) * k if isinstance(u, (tuple, list)) else u + (v - u) * k
    return np.array(C[-1][1], float) if isinstance(C[-1][1], (tuple, list)) else C[-1][1]
