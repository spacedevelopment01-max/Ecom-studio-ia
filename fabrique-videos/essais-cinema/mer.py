"""La mer : de vraies vagues de tempête (spectre de Phillips, transformée de Fourier), plus une vague géante qui avance, et l'écume qui va avec."""
import math, numpy as np
from scipy.ndimage import map_coordinates
G = 9.81
class Houle:
    def __init__(s, cote=230., n=512, vent=22., dirv=(0, -1), hs=7., g=1, coupe=.35):
        r = np.random.default_rng(g); s.n, s.cote = n, cote; k = np.fft.fftfreq(n, 1 / n) * 2 * math.pi / cote; s.kx, s.ky = np.meshgrid(k, k); K = np.hypot(s.kx, s.ky); K[0, 0] = 1e-6; s.K = K; Lw = vent ** 2 / G; d = np.array(dirv, float); d /= np.linalg.norm(d); c = (s.kx * d[0] + s.ky * d[1]) / K
        P = np.exp(-1 / (K * Lw) ** 2) / K ** 4 * (c ** 2) * np.where(c < 0, .12, 1) * np.exp(-(K * coupe) ** 2); P[0, 0] = 0; s.h0 = (r.standard_normal((n, n)) + 1j * r.standard_normal((n, n))) * np.sqrt(P / 2); s.w = np.sqrt(G * K); s.e = 1.; h = s.champs(0)[0]; s.e = hs / (4 * h.std())
    def champs(s, t, pincee=1.25):
        """hauteur, glissement horizontal, et pli de la surface (là où la crête casse)"""
        m = np.roll(np.flip(s.h0, (0, 1)), 1, (0, 1)).conj(); h = (s.h0 * np.exp(1j * s.w * t) + m * np.exp(-1j * s.w * t)) * s.e; f = lambda a: np.fft.ifft2(a * s.n * s.n).real / s.n ** 0 * 1. / (1.)
        q = -1j / s.K * h * pincee; Z, DX, DY = f(h), f(q * s.kx), f(q * s.ky); xx, yy, xy = f(1j * s.kx * q * s.kx), f(1j * s.ky * q * s.ky), f(1j * s.ky * q * s.kx); return Z, DX, DY, (1 + xx) * (1 + yy) - xy * xy
    def lit(s, C, X, Y):
        u = np.stack([(Y / s.cote * s.n) % s.n, (X / s.cote * s.n) % s.n]); return [map_coordinates(c, u, order=1, mode='grid-wrap') for c in C]
def montagne(X, Y, yc, A, avant=17., arriere=46., cambre=.55, g=0, large=230.):
    """une vague géante dont la crête est en y=yc et qui avance vers y négatif : rend hauteur, poussée vers l'avant, et la place sur la vague (-1 devant, +1 derrière)"""
    c = yc + 9 * np.sin(X / 61 + g) + 5 * np.sin(X / 23 + 1.7 + g) + (X / 70) ** 2 * 3; a = A * (.80 + .20 * np.cos(X / large * math.pi).clip(-1, 1)) * (1 + .07 * np.sin(X / 17 + g * 2)); s = Y - c; w = np.where(s < 0, avant, arriere); q = 1 / np.cosh(np.clip(s / w, -12, 12)) ** 2; creux = -.16 * a * np.exp(-((s + avant * 2.6) / (avant * 1.5)) ** 2); z = a * q + creux
    return z, -a * cambre * q ** 3, s / w, c
