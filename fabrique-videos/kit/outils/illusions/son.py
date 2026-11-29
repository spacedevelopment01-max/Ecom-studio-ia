#!/usr/bin/env python3
"""Clap, style « illusion » : le son calculé par l'ordinateur (numpy seul, rien à payer, rien de téléchargé).

Une piste stéréo (48 000 échantillons par seconde) où l'on pose des notes PILE au temps d'un contact :
    p = Piste(duree)
    p.poser(t, cloche(440), gain=0.3, pan=-0.2)     # la note commence à l'échantillon round(t * 48000)
    p.reverb(2.8, 0.25); p.ecrire(dossier / 'voix_finale.wav')   # réglé à -14 LUFS, crêtes sous -1,5 dB
Gammes : gamme('penta_majeure', 'D4', 3) -> fréquences (pentatonique : aucune note ne jure avec une autre, donc
des centaines de contacts font une nappe et pas un vacarme).
Timbres : cloche, marimba, verre, ploc, grain (sable), nappe (accord tenu). Aucun bruit de pas, jamais (règle permanente du
propriétaire) : ce fichier n'en a pas, et controle_illusion.py le vérifie.
"""
import json, pathlib, re, subprocess, sys, wave
import numpy as np

SR = 48000
RNG = np.random.default_rng(7)

# ---------------- gammes ----------------
NOTES = {'C': 0, 'C#': 1, 'Db': 1, 'D': 2, 'D#': 3, 'Eb': 3, 'E': 4, 'F': 5, 'F#': 6, 'Gb': 6, 'G': 7, 'G#': 8, 'Ab': 8, 'A': 9, 'A#': 10, 'Bb': 10, 'B': 11}
GAMMES = {
    'penta_majeure': [0, 2, 4, 7, 9],
    'penta_mineure': [0, 3, 5, 7, 10],
    'japonaise': [0, 2, 3, 7, 8],      # hirajoshi : plus mystérieuse
    'egyptienne': [0, 2, 5, 7, 10],    # suspendue, ni gaie ni triste
    'lydienne_penta': [0, 4, 6, 7, 11],
}

def hz(nom):
    """'A4' -> 440.0 ; 'D#3' -> …"""
    m = re.fullmatch(r'([A-G][#b]?)(-?\d)', nom)
    n = NOTES[m.group(1)] + 12 * (int(m.group(2)) + 1)
    return 440.0 * 2 ** ((n - 69) / 12)

def gamme(nom='penta_majeure', tonique='D4', octaves=3):
    f0 = hz(tonique)
    return [f0 * 2 ** ((o * 12 + d) / 12) for o in range(octaves) for d in GAMMES[nom]] + [f0 * 2 ** octaves]

# ---------------- timbres (un tableau numpy mono) ----------------
def _t(d): return np.arange(int(d * SR)) / SR

def _attaque(x, ms=2.0):
    n = max(1, int(ms * SR / 1000)); x[:n] *= np.linspace(0, 1, n) ** 2; return x

def cloche(f, d=2.2, brillance=1.0):
    """Une clochette douce (célesta / boîte à musique) : fondamentale longue, partiels un peu inharmoniques plus courts."""
    t = _t(d); x = np.zeros_like(t)
    for r, a, tau in [(1, 1.0, 0.9), (2.0, 0.42 * brillance, 0.35), (3.01, 0.18 * brillance, 0.18), (4.17, 0.10 * brillance, 0.10), (5.43, 0.05 * brillance, 0.06)]:
        if f * r < SR / 2.2: x += a * np.sin(2 * np.pi * f * r * t + r) * np.exp(-t / (tau * d / 2.2))
    return _attaque(x, 1.5) / 1.6

def marimba(f, d=1.0):
    t = _t(d); x = np.zeros_like(t)
    for r, a, tau in [(1, 1.0, 0.38), (3.93, 0.25, 0.06), (9.2, 0.06, 0.02)]:
        if f * r < SR / 2.2: x += a * np.sin(2 * np.pi * f * r * t) * np.exp(-t / tau)
    return _attaque(x, 3.0) / 1.2

def verre(f, d=1.6):
    """Un verre frappé : très pur, une pointe d'inharmonique."""
    t = _t(d)
    x = np.sin(2 * np.pi * f * t) * np.exp(-t / 0.55) + 0.22 * np.sin(2 * np.pi * f * 2.76 * t) * np.exp(-t / 0.12)
    return _attaque(x, 1.0) / 1.2

def ploc(f=520, d=0.35):
    """Une goutte : la hauteur tombe vite d'une octave, puis s'éteint."""
    t = _t(d); g = f * (1 + 1.2 * np.exp(-t / 0.012))
    ph = 2 * np.pi * np.cumsum(g) / SR
    return _attaque(np.sin(ph) * np.exp(-t / 0.07), 0.8)

def filtre(x, f1=None, f2=None, pente=0.15):
    """Filtre passe-bande doux par FFT (f1 = coupure basse, f2 = coupure haute, en Hz)."""
    n = len(x); X = np.fft.rfft(x, n); fr = np.fft.rfftfreq(n, 1 / SR); g = np.ones_like(fr)
    if f1: g *= 1 / (1 + (f1 / np.maximum(fr, 1)) ** 4)
    if f2: g *= 1 / (1 + (fr / f2) ** 4)
    return np.fft.irfft(X * g, n)

def grain(clair=1.0, d=0.012, rng=RNG):
    """Un grain de sable qui tombe : un tout petit bruit, doux (clair = plus ou moins aigu)."""
    t = _t(d); x = rng.standard_normal(len(t)) * np.exp(-t / (d / 4))
    return filtre(_attaque(x, 0.4), 900 * clair, 5200 * clair)

def nappe(freqs, d, montee=1.5, descente=2.0, rng=RNG):
    """Un accord tenu, très doux (pour les fonds musicaux) : sinus légèrement désaccordés, deux harmoniques."""
    t = _t(d); x = np.zeros_like(t)
    for f in freqs:
        for det in (-0.0018, 0.0016):
            ph = rng.uniform(0, 6.28)
            vib = 1 + 0.0009 * np.sin(2 * np.pi * rng.uniform(0.15, 0.35) * t + ph)
            ff = f * (1 + det) * vib
            phase = 2 * np.pi * np.cumsum(ff) / SR
            x += np.sin(phase) + 0.22 * np.sin(2 * phase + ph) + 0.07 * np.sin(3 * phase)
    env = np.minimum(1, t / montee) * np.minimum(1, np.maximum(0, (d - t) / descente))
    return x * env / (2.6 * len(freqs))

# ---------------- la piste ----------------
class Piste:
    def __init__(self, duree):
        self.n = int(round(duree * SR)); self.g = np.zeros(self.n + SR * 4); self.d = np.zeros(self.n + SR * 4)
        self.evenements = []   # (t, nom) : gardé pour vérifier le calage son / image

    def poser(self, t, x, gain=1.0, pan=0.0, nom=''):
        """Pose x à partir de l'échantillon round(t * SR) : c'est ce qui met le son pile sur l'image."""
        i = int(round(t * SR))
        if i < 0 or i >= self.n: return
        x = x[: len(self.g) - i]
        a = np.cos((pan + 1) * np.pi / 4) * gain * np.sqrt(2); b = np.sin((pan + 1) * np.pi / 4) * gain * np.sqrt(2)
        self.g[i:i + len(x)] += a * x; self.d[i:i + len(x)] += b * x
        if nom: self.evenements.append((round(t, 4), nom))

    def reverb(self, duree=2.6, melange=0.25, sombre=4500):
        """Réverbération de salle (convolution par FFT avec un bruit qui s'éteint) : c'est elle qui fond les notes en nappe."""
        n = int(duree * SR); t = np.arange(n) / SR
        sorties = []
        for canal, graine in ((self.g, 11), (self.d, 12)):
            r = np.random.default_rng(graine).standard_normal(n) * np.exp(-t * 6.9 / duree)
            r = filtre(r, 120, sombre); r[: int(0.012 * SR)] *= np.linspace(0, 1, int(0.012 * SR))
            r /= np.sqrt((r ** 2).sum())
            m = len(canal) + n; N = 1 << (m - 1).bit_length()
            w = np.fft.irfft(np.fft.rfft(canal, N) * np.fft.rfft(r, N), N)[: len(canal)]
            sorties.append(canal * (1 - melange) + w * melange * 3.0)
        self.g, self.d = sorties

    def stereo(self):
        return np.stack([self.g[: self.n], self.d[: self.n]], 1)

    def ecrire(self, chemin, lufs=-14.0, crete_db=-3.0):
        """Écrit le WAV 16 bits stéréo à -14 LUFS (mesure EBU R128 par FFmpeg), avec un limiteur doux sur les crêtes (-3 dB : marge pour l'encodage AAC, qui fait dépasser les attaques sèches)."""
        x = self.stereo()
        x[: int(0.004 * SR)] *= np.linspace(0, 1, int(0.004 * SR))[:, None]
        x[-int(0.3 * SR):] *= np.linspace(1, 0, int(0.3 * SR))[:, None]
        for _ in range(3):
            x = _limiter(x, 10 ** (crete_db / 20) * 0.94)
            _wav(chemin, x)
            I = mesurer_lufs(chemin)
            if I is None or abs(I - lufs) < 0.3: break
            x = x * 10 ** ((lufs - I) / 20)
        x = _limiter(x, 10 ** (crete_db / 20) * 0.94); _wav(chemin, x)
        return mesurer_lufs(chemin)

def _limiter(x, plafond):
    """Limiteur à anticipation 5 ms : le gain descend avant la crête, remonte en 80 ms. Aucune saturation."""
    a = np.abs(x).max(1); bloc = int(0.005 * SR)
    m = len(a) // bloc + 1; ap = np.zeros(m * bloc); ap[: len(a)] = a
    pk = ap.reshape(m, bloc).max(1); pk = np.maximum(pk, np.concatenate([pk[1:], [0]]))
    g = np.minimum(1, plafond / np.maximum(pk, 1e-9))
    for i in range(1, m):   # remontée lente
        g[i] = min(g[i], g[i - 1] + 0.06)
    gs = np.interp(np.arange(len(a)), np.arange(m) * bloc + bloc / 2, g)
    y = x * gs[:, None]
    return np.clip(y, -plafond, plafond)

def _wav(chemin, x):
    y = (np.clip(x, -1, 1) * 32767).astype('<i2')
    with wave.open(str(chemin), 'wb') as w:
        w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes(y.tobytes())

def ffmpeg():
    sys.path.insert(0, str(pathlib.Path(__file__).resolve().parents[1]))   # outils/ (systeme.py)
    import systeme
    return systeme.ffmpeg()

def mesurer_lufs(chemin):
    """Sonie intégrée (LUFS) et crête vraie d'un fichier son ou vidéo, par FFmpeg (filtre ebur128)."""
    r = subprocess.run([ffmpeg(), '-hide_banner', '-nostats', '-i', str(chemin), '-af', 'ebur128=peak=true', '-f', 'null', '-'], capture_output=True, text=True)
    m = re.findall(r'I:\s+(-?[\d.]+) LUFS', r.stderr)
    return float(m[-1]) if m else None

def crete_vraie(chemin):
    r = subprocess.run([ffmpeg(), '-hide_banner', '-nostats', '-i', str(chemin), '-af', 'ebur128=peak=true', '-f', 'null', '-'], capture_output=True, text=True)
    m = re.findall(r'Peak:\s+(-?[\d.]+|-inf) dBFS', r.stderr)
    return float(m[-1]) if m and m[-1] != '-inf' else None

# ---------------- la vidéo sans voix ----------------
def preparer_dossier(dossier, duree, couverture=1.0):
    """minutage.json sans mots, config.json sans musique ni bruitages : le son, c'est voix_finale.wav."""
    d = pathlib.Path(dossier)
    (d / 'minutage.json').write_text(json.dumps({'duree': duree, 'mots': []}), encoding='utf-8')
    (d / 'config.json').write_text(json.dumps({'duree': duree, 'couverture': couverture, 'musique': None, 'sons': [], 'sousTitres': 'aucun'}), encoding='utf-8')
    (d / 'phrases.txt').write_text('', encoding='utf-8')
    (d / 'controle.txt').write_text('Vidéo sans voix (illusion d’optique) : rien à comparer.\n', encoding='utf-8')

def _lire_mono(fichier):
    r = subprocess.run([ffmpeg(), '-v', 'error', '-i', str(fichier), '-ac', '1', '-ar', str(SR), '-f', 's16le', '-'], capture_output=True)
    return np.frombuffer(r.stdout, '<i2').astype(float) / 32768

def decalage(video, wav):
    """Décalage (ms) entre le son de la vidéo finie et voix_finale.wav, par corrélation sur les 20 premières secondes.
    0 = le rendu n'a rien décalé : chaque note reste à l'échantillon où on l'a posée."""
    a = _lire_mono(video)[: 20 * SR]; b = _lire_mono(wav)[: 20 * SR]
    n = 1 << (len(a) + len(b)).bit_length()
    c = np.fft.irfft(np.fft.rfft(a, n) * np.conj(np.fft.rfft(b, n)), n)
    k = int(np.argmax(c)); k = k - n if k > n // 2 else k
    return 1000 * k / SR

def calage(fichier, evenements, fenetre=0.06):
    """Vérifie que le son tombe pile : pour chaque temps d'événement (en s), cherche dans le son l'attaque la plus proche
    (première milliseconde où l'énergie aiguë dépasse 4 fois celle des 30 ms d'avant) ; rend l'écart médian et le pire (ms)."""
    x = filtre(_lire_mono(fichier), 1500, None)
    h = int(0.001 * SR); e = np.add.reduceat(x ** 2, np.arange(0, len(x), h)) / h
    ecarts = []
    for t in evenements:
        i = int(round(t * 1000)); a, b = max(31, i - int(fenetre * 1000)), min(len(e), i + int(fenetre * 1000))
        for j in range(a, b):
            if e[j] > 4 * e[j - 30:j].mean() + 1e-9 and e[j] > 1e-7:
                ecarts.append(j - i); break
    ecarts = np.array(ecarts)
    return {'n': len(ecarts), 'mediane_ms': float(np.median(ecarts)) if len(ecarts) else None, 'pire_ms': float(np.abs(ecarts).max()) if len(ecarts) else None}
