"""Le minutage de la voix : T(phrase, mot) = l'instant où ce mot commence (sans mot : le début de la phrase). Les accents et la ponctuation ne comptent pas."""
import json, pathlib, re, unicodedata
def _n(x): return ''.join(c for c in unicodedata.normalize('NFD', x.lower().replace('’', "'")) if c.isalnum())
def _provisoire(texte):
    """tant que la voix n'est pas enregistrée : un minutage deviné, juste pour placer les caméras"""
    M, t = [], 0.0
    for l in texte.strip().split('\n'):
        for w in re.findall(r"[^\s]+(?:\s[!?:;…])?", l): d = .12 + .05 * len(_n(w)); M.append(dict(w=w, s=t, e=t + d)); t += d + (.22 if w[-1] in '!?…:.' else .02)
        t += .15
    return dict(duree=t, mots=M)
class Temps:
    def __init__(s, dossier):
        d = pathlib.Path(dossier); m = json.loads((d / 'minutage.json').read_text()) if (d / 'minutage.json').exists() else _provisoire((d / 'texte.txt').read_text(encoding='utf-8')); s.duree = m['duree']; W = [(x['w'], x['s'], x['e']) for x in m['mots']]; s.P = []; i = 0
        for l in (d / 'texte.txt').read_text(encoding='utf-8').strip().split('\n'):
            n = _n(l); g = ''; P = []
            while i < len(W) and len(g) < len(n): g += _n(W[i][0]); P.append(W[i]); i += 1
            assert g == n, (g, n); s.P.append(P)
        s.mots = W
    def __call__(s, p, mot=None, k=0, fin=False):
        if p >= len(s.P): return s.duree
        if mot is None: return s.P[p][-1][2] if fin else s.P[p][0][1]
        L = [x for x in s.P[p] if _n(x[0]) == _n(mot) or _n(x[0]).endswith(_n(mot))]; assert L, (p, mot, [x[0] for x in s.P[p]]); return L[k][2 if fin else 1]
class Montage:
    """la voix posée dans le film, avec des respirations avant certaines phrases ; T(phrase, mot) est donné en temps du film.
    coupes = [(prise, début)…] : rend la durée de chaque prise"""
    def __init__(s, dossier, pauses, fin=1.6): s.d = pathlib.Path(dossier); s.v = Temps(dossier); s.o = []; c = 0; s.o = [c := c + (pauses[i] if i < len(pauses) else 0) for i in range(len(s.v.P))]; s.duree = s.v.duree + s.o[-1] + fin
    def __call__(s, p, mot=None, k=0, fin=False): return s.v(p, mot, k, fin) + s.o[p]
    def dans_voix(s, t):
        """l'instant du film, ramené à l'instant de la voix (sans les respirations ajoutées)"""
        p = max([i for i, P in enumerate(s.v.P) if P[0][1] + s.o[i] - .05 <= t] or [0]); return t - s.o[p]
    def coupes(s, C): s.C = C; s.D = {n: (C[i + 1][1] if i + 1 < len(C) else s.duree) - d for i, (n, d) in enumerate(C)}; s.G = dict(C); return s.D
    def mots(s): return [(w, a + o, b + o, i) for i, (P, o) in enumerate(zip(s.v.P, s.o)) for w, a, b in P]
    def audio(s, sortie, sr=48000):
        """écrit la voix avec ses respirations"""
        import subprocess, numpy as np
        a = np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', str(s.d / 'voix_finale.wav'), '-ac', '1', '-ar', str(sr), '-f', 'f32le', '-'], capture_output=True).stdout, np.float32); O = np.zeros(int(s.duree * sr), np.float32); P = s.v.P
        for i in range(len(P)):
            d = 0 if i == 0 else (P[i - 1][-1][2] + P[i][0][1]) / 2; e = s.v.duree if i + 1 == len(P) else (P[i][-1][2] + P[i + 1][0][1]) / 2; x = a[int(d * sr):int(e * sr)].copy(); f = min(len(x) // 2, int(.006 * sr)); x[:f] *= np.linspace(0, 1, f); x[-f:] *= np.linspace(1, 0, f); j = int((d + s.o[i]) * sr); O[j:j + len(x)] += x[:max(0, len(O) - j)]
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(sr), '-ac', '1', '-i', '-', str(sortie)], input=O.tobytes(), check=True)
