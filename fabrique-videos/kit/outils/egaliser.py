"""La voix, phrase par phrase, à une force voisine (outils/rendu.py, juste avant le mixage ; toutes les voix, gratuites ou non).

3.33 : dans une vraie vidéo lue par la voix gratuite, une phrase sortait 8 dB plus fort qu'une autre : « re-flop. » se perdait juste
après « En 1957, deux inventeurs… ». Sur un téléphone, dans la rue, une phrase faible ne s'entend plus. Le jeu reste : une phrase
garde jusqu'à 1,5 dB d'écart avec les autres, et un cinquième de ce qui dépasse. Le volume ne change qu'aux blancs entre deux
phrases, en douceur ; la durée de la voix ne bouge jamais (les images restent calées)."""
import re, sys, wave
import numpy as np

LIBRE, RESTE, MAXI = 1.5, 0.2, 6.0


def ponderation(f, sr):
    """la façon dont l'oreille pèse chaque fréquence (pondération K, norme UIT-R BS.1770)"""
    z = np.exp(-2j * np.pi * f / sr)
    def filtre(b, a): return (b[0] + b[1] * z + b[2] * z * z) / (a[0] + a[1] * z + a[2] * z * z)
    k, q, h = np.tan(np.pi * 1681.974450955533 / sr), 0.7071752369554196, 10 ** (3.999843853973347 / 20)
    b = h ** 0.4996667741545416; a0 = 1 + k / q + k * k
    aigus = filtre([(h + b * k / q + k * k) / a0, 2 * (k * k - h) / a0, (h - b * k / q + k * k) / a0], [1, 2 * (k * k - 1) / a0, (1 - k / q + k * k) / a0])
    k, q = np.tan(np.pi * 38.13547087602444 / sr), 0.5003270373238773; a0 = 1 + k / q + k * k
    return np.abs(aigus * filtre([1, -2, 1], [1, 2 * (k * k - 1) / a0, (1 - k / q + k * k) / a0]))


def force(x, sr):
    """la force ressentie d'un passage (dB) : ses moments où l'on parle, sans ses blancs, par fenêtres de 0,2 s (l'oreille ne
    suit pas plus vite : un mot très court paraît moins fort que sa pointe) ; None pour un silence"""
    if len(x) < int(0.12 * sr): return None
    y = np.fft.irfft(np.fft.rfft(x) * ponderation(np.fft.rfftfreq(len(x), 1 / sr), sr), len(x))
    h = int(0.01 * sr); n = len(y) // h; c = np.concatenate([[0], np.cumsum((y[:n * h].reshape(n, h) ** 2).mean(1))]); w = min(20, n)
    e = (c[w:] - c[:-w]) / w
    if e.max() < 1e-8: return None
    return float(10 * np.log10(e[e > e.max() / 10].mean()))


def phrases(mots):
    """[(début, fin)] de chaque phrase, d'après sa ponctuation"""
    P, debut = [], None
    for k, m in enumerate(mots):
        debut = float(m['s']) if debut is None else debut
        if re.search(r'[.!?…][»"”’)\s]*$', str(m.get('w', ''))) or k == len(mots) - 1:
            if float(m['e']) > debut: P.append((debut, float(m['e'])))
            debut = None
    return P


def gains(F, D):
    """le réglage de chaque phrase (dB) : vers la force du milieu, pesée par la durée des phrases"""
    X = sorted((f, d) for f, d in zip(F, D) if f is not None); total, vu, milieu = sum(d for _, d in X), 0, None
    for f, d in X:
        vu += d
        if vu >= total / 2: milieu = f; break
    G = []
    for f, d in zip(F, D):
        if f is None or milieu is None or f < milieu - 15: G.append(0.0); continue   # un passage presque muet : ce n'est pas une phrase faible
        e = f - milieu; G.append(0.0 if abs(e) <= LIBRE else float(-np.sign(e) * min(MAXI, (abs(e) - LIBRE) * (1 - RESTE))))
    return G


def egaliser(x, sr, mots):
    """rend (la voix réglée, l'écart avant, l'écart après) ; x : échantillons (n,) ou (n, voies) entre -1 et 1"""
    P = phrases(mots); mono = x if x.ndim == 1 else x.mean(1)
    F = [force(mono[int(a * sr):int(b * sr)], sr) for a, b in P]; G = gains(F, [b - a for a, b in P])
    V = [f for f in F if f is not None]
    if len(V) < 2 or max(map(abs, G)) < 0.3: return x, 0.0, 0.0
    T, D = [0.0], [G[0]]
    for (a, b), (c, d), g, h in zip(P, P[1:], G, G[1:]):
        # le point le plus calme entre les deux phrases : c'est là que le volume change
        i, j = max(0, int((b - 0.1) * sr)), min(len(mono), int((c + 0.1) * sr)); pas = max(1, int(0.01 * sr)); n = (j - i) // pas
        milieu = (i + (int(np.argmin((mono[i:i + n * pas].reshape(n, pas) ** 2).mean(1))) + 0.5) * pas) / sr if n > 1 else (b + c) / 2
        demi = min(0.15, max(0.03, (c - b) / 2))
        t0, t1 = max(T[-1] + 1e-4, milieu - demi), max(T[-1] + 2e-4, milieu + demi); T += [t0, t1]; D += [g, h]
    y = 10 ** (np.interp(np.arange(len(mono)) / sr, T, D) / 20); y = x * (y if x.ndim == 1 else y[:, None])
    pic = float(np.abs(y).max()); y = y * min(1.0, 0.95 / pic) if pic else y
    A = [f + g for f, g in zip(F, G) if f is not None]
    return y, max(V) - min(V), max(A) - min(A)


def fichier(entree, sortie, mots):
    """règle un wav 16 bits ; rend (écart avant, écart après) en dB, ou None quand il n'y avait rien à régler (rien n'est écrit)"""
    with wave.open(str(entree), 'rb') as f:
        v, o, sr = f.getnchannels(), f.getsampwidth(), f.getframerate(); x = f.readframes(f.getnframes())
    if o != 2 or not mots: return None
    x = np.frombuffer(x, dtype='<i2').astype(np.float64) / 32768; x = x if v == 1 else x.reshape(-1, v)
    y, avant, apres = egaliser(x, sr, mots)
    if not avant: return None
    with wave.open(str(sortie), 'wb') as f:
        f.setnchannels(v); f.setsampwidth(2); f.setframerate(sr); f.writeframes((np.clip(y, -1, 1) * 32767).astype('<i2').tobytes())
    return avant, apres
