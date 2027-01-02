"""Les courbes du mouvement, communes au calcul et au labo (sans Blender)."""
import math, numpy as np
PI, TAU, IPS = math.pi, 2 * math.pi, 24
k01 = lambda t, a=0., b=1.: max(0., min(1., (t - a) / (b - a))); mel = lambda a, b, u: a + (b - a) * u
doux = lambda u: k01(u) ** 2 * (3 - 2 * k01(u)); sort = lambda u, p=3: 1 - (1 - k01(u)) ** p; entre = lambda u, p=3: k01(u) ** p
def lin(c): c = c.lstrip('#'); return tuple((lambda v: v / 12.92 if v <= .04045 else ((v + .055) / 1.055) ** 2.4)(int(c[i:i + 2], 16) / 255) for i in (0, 2, 4))
def cle(t, K, lisse=True):
    """valeur au temps t d'une suite [(temps, valeur)] : courbe qui passe par tous les points, sans à-coup"""
    T = [k[0] for k in K]; V = [np.atleast_1d(np.array(k[1], float)) for k in K]
    if t <= T[0]: return V[0] if len(V[0]) > 1 else float(V[0][0])
    if t >= T[-1]: return V[-1] if len(V[-1]) > 1 else float(V[-1][0])
    i = max(j for j in range(len(T) - 1) if T[j] <= t); h = T[i + 1] - T[i]; u = (t - T[i]) / h
    def pente(j):
        if j == 0 or j == len(T) - 1: return 0 * V[0]
        a, b = (V[j] - V[j - 1]) / (T[j] - T[j - 1]), (V[j + 1] - V[j]) / (T[j + 1] - T[j]); return np.where(a * b > 0, 2 * a * b / np.where(a + b == 0, 1, a + b), 0)
    if not lisse: v = V[i] + (V[i + 1] - V[i]) * u
    else: v = (2 * u ** 3 - 3 * u ** 2 + 1) * V[i] + (u ** 3 - 2 * u ** 2 + u) * h * pente(i) + (3 * u ** 2 - 2 * u ** 3) * V[i + 1] + (u ** 3 - u ** 2) * h * pente(i + 1)
    return v if len(v) > 1 else float(v[0])
def tremble(t, a=1., g=0):
    """la main de l'opérateur : trois ondes lentes qui ne se répètent pas"""
    return np.array([sum(math.sin(t * f * TAU + p + g * 3.1 + k * 1.7) * q for f, p, q in ((.37, 0, .5), (.83, 2, .3), (1.9, 4, .13))) for k in range(3)]) * a
def bout(fichier, debut, fin, **plus):
    """relit dans un essai ses courbes à lui (caméra, moments forts), sans ouvrir Blender"""
    import pathlib; t = (pathlib.Path(__file__).parent / fichier).read_text(); M = {**globals(), **plus}; exec(t[t.index(debut):t.index(fin)], M); return M
