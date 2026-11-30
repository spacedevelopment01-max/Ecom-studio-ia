"""Clap — la musique calculée par l'ordinateur (numpy seul, gratuit) pour les formats physiques.

Le principe : une grille d'accords tourne en fond (une nappe douce), et chaque événement de la simulation (un rebond,
un anneau qui casse, une bille éliminée) joue LA NOTE SUIVANTE d'une mélodie, prise dans l'accord qui sonne à cet
instant. La mélodie avance donc avec la physique et reste toujours juste ; rien ne ressemble à un bruit sec répété.
Chaque note est posée à l'échantillon près (round(t × 48 000)), t étant le temps exact du contact calculé.

    h = Harmonie(rng)                         # tonalité, mode, grille et tempo tirés de la graine
    p = Piste(duree)
    m = Melodie(h, rng)
    p.poser(t, m.note_suivante(t, force), gain=…, pan=…)
    h.nappe(p, 0, duree)                      # le fond
    p.reverb(); p.ecrire('voix_finale.wav')   # -14 LUFS, crêtes sous -3 dB (marge pour l'AAC)
"""
import pathlib, re, subprocess, wave
import numpy as np
from commun import systeme

SR = 48000
NOTES = {'C': 0, 'C#': 1, 'Db': 1, 'D': 2, 'D#': 3, 'Eb': 3, 'E': 4, 'F': 5, 'F#': 6, 'Gb': 6, 'G': 7, 'G#': 8, 'Ab': 8, 'A': 9, 'A#': 10, 'Bb': 10, 'B': 11}
MODES = {
    'majeur': [0, 2, 4, 5, 7, 9, 11],
    'mineur': [0, 2, 3, 5, 7, 8, 10],
    'dorien': [0, 2, 3, 5, 7, 9, 10],
    'lydien': [0, 2, 4, 6, 7, 9, 11],
    'mixolydien': [0, 2, 4, 5, 7, 9, 10],
}
# des grilles qui sonnent (degrés de la gamme, 0 = tonique), par mode
GRILLES = {
    'majeur': [[0, 4, 5, 3], [0, 5, 3, 4], [5, 3, 0, 4], [0, 3, 5, 4], [3, 4, 2, 5], [0, 2, 3, 4]],
    'mineur': [[0, 5, 2, 6], [0, 3, 6, 2], [0, 6, 5, 6], [5, 6, 0, 0], [0, 3, 4, 0]],
    'dorien': [[0, 3, 0, 3], [0, 6, 3, 0], [0, 2, 3, 6]],
    'lydien': [[0, 1, 0, 1], [0, 1, 5, 4], [0, 4, 1, 0]],
    'mixolydien': [[0, 6, 3, 0], [0, 3, 6, 3], [0, 4, 6, 3]],
}


def hz(midi):
    return 440.0 * 2 ** ((midi - 69) / 12)


def _t(d):
    return np.arange(int(d * SR)) / SR


def _attaque(x, ms):
    n = max(1, min(len(x), int(ms * SR / 1000)))
    x[:n] *= np.sin(np.linspace(0, np.pi / 2, n)) ** 2
    return x


# ---------------- les timbres (tableaux mono) ----------------
def celesta(f, d=1.8, eclat=1.0):
    """Une petite boîte à musique : fondamentale ronde, harmoniques brèves. Doux, jamais claquant."""
    t = _t(d); x = np.zeros_like(t)
    for r, a, tau in ((1, 1.0, 0.75), (2, 0.30 * eclat, 0.22), (3, 0.10 * eclat, 0.10), (4.2, 0.05 * eclat, 0.05)):
        if f * r < SR / 2.3: x += a * np.sin(2 * np.pi * f * r * t) * np.exp(-t / (tau * d / 1.8))
    return _attaque(x, 4.0) / 1.45


def kalimba(f, d=1.4):
    """Une lame de kalimba : boisé, très doux."""
    t = _t(d)
    x = np.sin(2 * np.pi * f * t) * np.exp(-t / 0.45) + 0.18 * np.sin(2 * np.pi * f * 5.4 * t) * np.exp(-t / 0.03) \
        + 0.12 * np.sin(2 * np.pi * f * 2 * t) * np.exp(-t / 0.2)
    return _attaque(x, 3.0) / 1.25


def harpe(f, d=2.2):
    """Une corde pincée (synthèse de Karplus-Strong, amortie) : chaude, se fond bien en arpège."""
    n = int(d * SR); p = max(2, int(SR / f))
    rng = np.random.default_rng(int(f * 10))
    buf = rng.uniform(-1, 1, p) * np.hanning(p)
    out = np.zeros(n); k = 0.996
    for i in range(0, n, p):
        m = min(p, n - i); out[i:i + m] = buf[:m]
        buf = k * 0.5 * (buf + np.roll(buf, -1))
    # adoucit le haut du spectre
    out = np.convolve(out, np.ones(4) / 4, 'same')
    return _attaque(out, 2.0) * 0.9


def cloche(f, d=3.0):
    """Une cloche douce (accords, anneau qui casse, fin)."""
    t = _t(d); x = np.zeros_like(t)
    for r, a, tau in ((1, 1.0, 1.1), (2.0, 0.35, 0.45), (2.76, 0.16, 0.25), (5.4, 0.06, 0.08)):
        if f * r < SR / 2.3: x += a * np.sin(2 * np.pi * f * r * t + r) * np.exp(-t / (tau * d / 3))
    return _attaque(x, 3.0) / 1.5


def souffle(d=0.6, haut=True, rng=None):
    """Un souffle doux qui monte ou descend (bris d'anneau, élimination) : bruit filtré, sans attaque sèche."""
    rng = rng or np.random.default_rng(3)
    t = _t(d); x = rng.standard_normal(len(t))
    x = filtre(x, 400, 5000)
    env = np.sin(np.pi * np.clip(t / d, 0, 1)) ** 2
    return x * env / (np.abs(x).max() + 1e-9) * 0.5


TIMBRES = {'celesta': celesta, 'kalimba': kalimba, 'harpe': harpe}


def filtre(x, f1=None, f2=None):
    n = len(x); X = np.fft.rfft(x); fr = np.fft.rfftfreq(n, 1 / SR); g = np.ones_like(fr)
    if f1: g *= 1 / (1 + (f1 / np.maximum(fr, 1)) ** 4)
    if f2: g *= 1 / (1 + (fr / f2) ** 4)
    return np.fft.irfft(X * g, n)


# ---------------- l'harmonie : tonalité, grille, nappe ----------------
class Harmonie:
    def __init__(self, rng, mode=None, tonique=None, mesure=None, grille=None):
        self.mode = mode or str(rng.choice(['majeur', 'majeur', 'mineur', 'dorien', 'lydien', 'mixolydien']))
        self.tonique = tonique if tonique is not None else int(rng.integers(48, 56))  # do3 … sol3 (midi)
        self.mesure = mesure or float(np.round(rng.uniform(2.2, 3.2), 2))          # secondes par accord
        G = GRILLES[self.mode]
        self.grille = grille or [int(x) for x in G[int(rng.integers(len(G)))]]
        self.echelle = MODES[self.mode]

    def degre(self, k):
        """hauteur midi du k-ième degré (k peut dépasser 7 : octaves suivantes)"""
        o, r = divmod(k, 7)
        return self.tonique + 12 * o + self.echelle[r]

    def accord(self, t):
        i = int(max(0, t) // self.mesure) % len(self.grille)
        return self.grille[i]

    def notes_accord(self, t, bas=60, haut=88):
        """les notes de l'accord qui sonne au temps t, entre deux hauteurs midi"""
        r = self.accord(t)
        classes = {(self.degre(r + k)) % 12 for k in (0, 2, 4)}
        return [m for m in range(bas, haut + 1) if m % 12 in classes]

    def nappe(self, piste, t0, t1, gain=0.16, basse=True):
        """le fond : chaque accord tenu, attaques lentes, légèrement désaccordé (ni sec, ni criard)."""
        rng = np.random.default_rng(self.tonique * 31 + len(self.grille))
        n = int(np.ceil((t1 - t0) / self.mesure)) + 1
        for i in range(n):
            t = t0 + i * self.mesure
            if t >= t1: break
            r = self.accord(t + 0.01)
            d = min(self.mesure * 1.6, t1 - t + 1.5)
            hs = [self.degre(r) + 12, self.degre(r + 2) + 12, self.degre(r + 4) + 12]
            x = _nappe([hz(h) for h in hs], d, montee=min(0.9, self.mesure * 0.35), descente=min(1.4, d * 0.5), rng=rng)
            piste.poser(t, x, gain=gain, pan=0.0)
            if basse:
                b = _basse(hz(self.degre(r) - 12 if self.degre(r) - 12 >= 36 else self.degre(r)), min(self.mesure * 1.1, d))
                piste.poser(t, b, gain=gain * 0.9)

    def pulsation(self, piste, t0, t1, bpm=104, gain=0.1, monte=None):
        """une pulsation douce de basse pincée (la course) : croches sur la fondamentale de l'accord"""
        pas = 60 / bpm / 2
        t = t0; i = 0
        while t < t1:
            r = self.accord(t + 0.01)
            m = self.degre(r) - 12 + (12 if i % 4 == 2 else 0)
            g = gain * (0.85 if i % 2 else 1.0) * (monte(t) if monte else 1.0)
            piste.poser(t, _pince(hz(m)), gain=g, pan=-0.15 if i % 2 else 0.15)
            t += pas; i += 1


def _nappe(freqs, d, montee=0.8, descente=1.2, rng=None):
    rng = rng or np.random.default_rng(1)
    t = _t(d); x = np.zeros_like(t)
    for f in freqs:
        for det in (-0.0025, 0.0021):
            ph = rng.uniform(0, 6.28)
            ff = f * (1 + det) * (1 + 0.0012 * np.sin(2 * np.pi * rng.uniform(0.15, 0.4) * t + ph))
            phase = 2 * np.pi * np.cumsum(ff) / SR
            x += np.sin(phase) + 0.18 * np.sin(2 * phase + ph) + 0.05 * np.sin(3 * phase)
    env = np.minimum(1, t / montee) * np.clip((d - t) / descente, 0, 1)
    return x * env / (2.4 * len(freqs))


def _basse(f, d):
    t = _t(d)
    x = np.sin(2 * np.pi * f * t) + 0.25 * np.sin(4 * np.pi * f * t)
    env = np.minimum(1, t / 0.08) * np.exp(-t / (d * 0.7))
    return x * env * 0.8


def _pince(f, d=0.32):
    t = _t(d)
    x = (np.sin(2 * np.pi * f * t) + 0.3 * np.sin(4 * np.pi * f * t) + 0.1 * np.sin(6 * np.pi * f * t)) * np.exp(-t / 0.09)
    return _attaque(x, 5.0) * 0.8


# ---------------- la mélodie qui avance à chaque événement ----------------
class Melodie:
    """Une ligne qui monte et descend par petits pas (jamais de saut criard) ; à chaque appel, la note suivante,
    accrochée à la note de l'accord la plus proche. Le timbre et le registre viennent de la graine."""

    def __init__(self, harmonie, rng, timbre=None, bas=67, haut=88, duree_note=1.6):
        self.h = harmonie; self.rng = rng
        self.timbre = timbre or str(rng.choice(['celesta', 'kalimba', 'harpe']))
        self.bas, self.haut = bas, haut
        self.pos = float((bas + haut) / 2 - 3)
        self.dir = 1
        self.cache = {}
        self.duree = duree_note
        # un motif de pas (en notes d'accord) qui se répète, tiré une fois : c'est ce qui fait une vraie phrase
        motifs = [[1, 1, 1, -1, 1, 1, -1, -1], [1, 1, -1, 1, 1, -1, -1, -1], [1, -1, 1, 1, 1, -1, -1, 1], [1, 1, 1, 1, -1, -1, -1, -1], [1, 1, -1, -1, 1, 1, 1, -1]]
        self.motif = motifs[int(rng.integers(len(motifs)))]
        self.i = 0
        self.derniere = None

    def son(self, midi):
        if midi not in self.cache:
            self.cache[midi] = TIMBRES[self.timbre](hz(midi), self.duree)
        return self.cache[midi]

    def note_suivante(self, t):
        cand = self.h.notes_accord(t, self.bas, self.haut)
        if not cand: cand = [self.bas]
        # rang de la note la plus proche de la position courante, puis le pas du motif
        j = int(np.argmin([abs(c - self.pos) for c in cand]))
        pas = self.motif[self.i % len(self.motif)] * self.dir
        self.i += 1
        j2 = j + pas
        if j2 < 0 or j2 >= len(cand):
            self.dir = -self.dir; j2 = j - pas
        j2 = int(np.clip(j2, 0, len(cand) - 1))
        m = cand[j2]
        if m == self.derniere and len(cand) > 1:
            j2 = j2 + (1 if j2 + 1 < len(cand) else -1); m = cand[j2]
        self.pos = m; self.derniere = m
        return m


# ---------------- la piste stéréo ----------------
class Piste:
    def __init__(self, duree):
        self.n = int(round(duree * SR)) + 1
        self.g = np.zeros(self.n + SR * 5); self.d = np.zeros(self.n + SR * 5)

    def poser(self, t, x, gain=1.0, pan=0.0):
        """x commence à l'échantillon round(t × SR) : le son tombe pile sur l'image du contact."""
        i = int(round(t * SR))
        if i < 0 or i >= self.n: return
        x = x[: len(self.g) - i]
        pan = float(np.clip(pan, -1, 1))
        a = np.cos((pan + 1) * np.pi / 4) * gain * np.sqrt(2); b = np.sin((pan + 1) * np.pi / 4) * gain * np.sqrt(2)
        self.g[i:i + len(x)] += a * x; self.d[i:i + len(x)] += b * x

    def reverb(self, duree=2.4, melange=0.28, sombre=5200):
        """une salle douce (convolution par FFT avec un bruit qui s'éteint) : elle fond les notes ensemble"""
        n = int(duree * SR); t = np.arange(n) / SR; res = []
        for canal, gr in ((self.g, 21), (self.d, 22)):
            r = np.random.default_rng(gr).standard_normal(n) * np.exp(-t * 6.9 / duree)
            r = filtre(r, 150, sombre); m = int(0.015 * SR); r[:m] *= np.linspace(0, 1, m)
            r /= np.sqrt((r ** 2).sum())
            N = 1 << (len(canal) + n - 1).bit_length()
            w = np.fft.irfft(np.fft.rfft(canal, N) * np.fft.rfft(r, N), N)[: len(canal)]
            res.append(canal * (1 - melange) + w * melange * 2.6)
        self.g, self.d = res

    def stereo(self):
        return np.stack([self.g[: self.n], self.d[: self.n]], 1)

    def ecrire(self, chemin, lufs=-14.0, crete_db=-3.0):
        """WAV 16 bits stéréo à -14 LUFS (mesuré par FFmpeg), limiteur doux : aucune saturation."""
        x = self.stereo().copy()
        if np.abs(x).max() < 1e-9:
            _wav(chemin, x); return None
        m = int(0.005 * SR); x[:m] *= np.linspace(0, 1, m)[:, None]
        m = int(0.4 * SR); x[-m:] *= np.linspace(1, 0, m)[:, None]
        plafond = 10 ** (crete_db / 20)
        x = egaliser(x)
        x = x / np.abs(x).max() * plafond
        for _ in range(4):
            x = limiteur(x, plafond)
            _wav(chemin, x)
            I = sonie(chemin)
            if I is None or abs(I - lufs) < 0.3: break
            x = x * 10 ** ((lufs - I) / 20)
        x = limiteur(x, plafond); _wav(chemin, x)
        return sonie(chemin)


def egaliser(x, fenetre=3.0, force=0.7, maxi_db=6.0):
    """resserre doucement les écarts de volume sur quelques secondes (un début calme, une fin en fanfare) : sinon le
    réglage final de outils/rendu.py (loudnorm, une passe) les compresse lui-même et la vidéo finit plus fort que -14 LUFS"""
    m = x.mean(1); pas = int(0.1 * SR); n = len(m) // pas
    if n < 5: return x
    e = np.sqrt(np.convolve((m[: n * pas].reshape(n, pas) ** 2).mean(1), np.ones(int(fenetre / 0.1)) / int(fenetre / 0.1), 'same') + 1e-12)
    ref = np.median(e[e > np.percentile(e, 20)]) if (e > 0).any() else 1
    g = np.clip((ref / e) ** force, 10 ** (-maxi_db / 20), 10 ** (maxi_db / 20))
    g = np.convolve(g, np.ones(10) / 10, 'same')
    return x * np.interp(np.arange(len(m)), np.arange(n) * pas + pas / 2, g)[:, None]


def limiteur(x, plafond):
    """anticipation 5 ms, remontée douce : le gain baisse avant la crête, jamais d'écrêtage audible"""
    a = np.abs(x).max(1); bloc = int(0.005 * SR)
    m = len(a) // bloc + 1; ap = np.zeros(m * bloc); ap[: len(a)] = a
    pk = ap.reshape(m, bloc).max(1); pk = np.maximum(pk, np.concatenate([pk[1:], [0]]))
    g = np.minimum(1, plafond * 0.97 / np.maximum(pk, 1e-9))
    for i in range(1, m): g[i] = min(g[i], g[i - 1] + 0.05)
    gs = np.interp(np.arange(len(a)), np.arange(m) * bloc + bloc / 2, g)
    return np.clip(x * gs[:, None], -plafond, plafond)


def _wav(chemin, x):
    y = (np.clip(x, -1, 1) * 32767).astype('<i2')
    with wave.open(str(chemin), 'wb') as w:
        w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes(y.tobytes())


def _ebur(chemin):
    r = subprocess.run([systeme.ffmpeg(), '-hide_banner', '-nostats', '-i', str(chemin), '-af', 'ebur128=peak=true', '-f', 'null', '-'],
                       capture_output=True, text=True)
    return r.stderr


def sonie(chemin):
    m = re.findall(r'I:\s+(-?[\d.]+) LUFS', _ebur(chemin))
    return float(m[-1]) if m else None


def crete(chemin):
    m = re.findall(r'Peak:\s+(-?[\d.]+|-inf) dBFS', _ebur(chemin))
    return float(m[-1]) if m and m[-1] != '-inf' else None


def silence(chemin, duree):
    _wav(chemin, np.zeros((int(duree * SR), 2)))
