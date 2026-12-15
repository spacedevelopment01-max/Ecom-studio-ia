"""L'effet sur la voix (3.29) : la voix comme sortie d'un petit haut-parleur de radio, tout près de l'oreille (« intercom »),
centrée, dense, légèrement métallique, en gardant le timbre, la hauteur et le rythme de la voix. Réglé par le client dans la
salle de montage (« Le son sous la voix › Effet sur la voix ») : aucun, léger, moyen ou marqué ; `effet_voix` dans config.json
de la vidéo, ou dans reglages.json du compte pour toutes ses vidéos. Il lui appartient : Claude ne l'écrit jamais.

Fait d'après les réglages que le propriétaire a donnés et choisis à l'écoute (15 décembre 2026, essai du 49.3) : la voix,
coupée sous 70 Hz et compressée (3:1, attaque 8 ms, relâchement 90 ms), est mêlée à une copie « radio » (coupée sous 210 Hz et
au-dessus de 4,6 kHz, médiums relevés de 1,5 dB à 820 Hz et de 3 dB à 1,65 kHz, saturation douce sur les pointes) : 40 % de
radio en léger, 55 % en moyen, 70 % en marqué. Tout est calculé avec numpy (le FFmpeg réduit des ordinateurs des clients n'a
pas ces filtres) ; outils/rendu.py l'applique au montage sur une copie : voix_finale.wav ne change jamais.

python3 outils/effet_voix.py <entrée.wav> <sortie.wav> leger|moyen|marque
"""
import math, pathlib, subprocess, sys, tempfile, wave
import numpy as np

NIVEAUX = {'leger': 0.40, 'moyen': 0.55, 'marque': 0.70}
NOMS = {'aucun': 'Aucun', 'leger': 'Radio, léger', 'moyen': 'Radio, moyen', 'marque': 'Radio, marqué'}


def niveau_de(D):
    """l'effet choisi pour la vidéo du dossier D : le sien (config.json), sinon celui de sa chaîne (reglages.json), sinon aucun"""
    import json
    D = pathlib.Path(D)
    for f in (D / 'config.json', D.parent.parent / 'reglages.json'):
        try: e = json.loads(f.read_text(encoding='utf-8')).get('effet_voix')
        except Exception: e = None
        if e in NIVEAUX or e == 'aucun': return None if e == 'aucun' else e
    return None


def _biquad(kind, f0, q, gain_db, sr, w):
    """réponse en fréquence d'un filtre à deux pôles (formules RBJ, celles de FFmpeg), aux pulsations w"""
    A = 10 ** (gain_db / 40); w0 = 2 * math.pi * f0 / sr; c, s = math.cos(w0), math.sin(w0); al = s / (2 * q)
    if kind == 'passe-haut': b = [(1 + c) / 2, -(1 + c), (1 + c) / 2]; a = [1 + al, -2 * c, 1 - al]
    elif kind == 'passe-bas': b = [(1 - c) / 2, 1 - c, (1 - c) / 2]; a = [1 + al, -2 * c, 1 - al]
    else: b = [1 + al * A, -2 * c, 1 - al * A]; a = [1 + al / A, -2 * c, 1 - al / A]
    z = np.exp(-1j * w)
    return (b[0] + b[1] * z + b[2] * z * z) / (a[0] + a[1] * z + a[2] * z * z)


def _filtrer(x, sr, filtres):
    """applique une suite de filtres à deux pôles d'un coup, dans le domaine des fréquences (la même réponse que les filtres
    de FFmpeg, gain et phase compris), avec une marge de silence pour que leur traîne ne revienne pas au début"""
    n = len(x) + sr // 2; N = 1 << (n - 1).bit_length()
    w = 2 * math.pi * np.fft.rfftfreq(N)
    H = np.ones(len(w), complex)
    for f in filtres: H *= _biquad(*f, sr, w)
    return np.fft.irfft(np.fft.rfft(x, N) * H, N)[:len(x)]


def _compresser(x, sr, seuil=0.1, ratio=3.0, attaque=0.008, relache=0.09, gain=1.5):
    """compresseur sur la force moyenne (RMS), comme l'acompressor de FFmpeg, calculé par petits blocs de 32 échantillons"""
    B = 32; nb = math.ceil(len(x) / B)
    p = np.pad(x, (0, nb * B - len(x))).reshape(nb, B)
    puissance = (p * p).mean(1)
    ka, kr = math.exp(-B / (attaque * sr)), math.exp(-B / (relache * sr))
    env = np.empty(nb); e = 0.0
    for i, v in enumerate(puissance.tolist()):
        k = ka if v > e else kr
        e = k * e + (1 - k) * v; env[i] = e
    rms = np.sqrt(np.maximum(env, 1e-12))
    red = np.where(rms > seuil, (seuil * (rms / seuil) ** (1 / ratio)) / rms, 1.0)
    g = np.interp(np.arange(len(x)), np.arange(nb) * B + B / 2, red)
    return x * g * gain


def _saturer(x, seuil=0.62):
    """saturation douce sur les pointes seulement : rien ne change sous le seuil, au-dessus la pointe s'arrondit"""
    a = np.abs(x); haut = a > seuil
    y = x.copy()
    y[haut] = np.sign(x[haut]) * (seuil + (1 - seuil) * np.tanh((a[haut] - seuil) / (1 - seuil)))
    return y


def appliquer(x, sr, niveau):
    """la voix x (mono, flottants) avec l'effet radio au niveau donné ; même longueur, crêtes à -1 dB"""
    mouille = NIVEAUX[niveau]
    x = np.asarray(x, dtype=np.float64)
    # la voix ramenée à une force de parole régulière (environ -20 dB sur les passages parlés), comme le réglage d'origine
    t = max(1, int(0.05 * sr)); n = len(x) // t
    if n:
        r = np.sqrt((x[:n * t].reshape(n, t) ** 2).mean(1)); parle = r[r > 10 ** (-45 / 20)]
        if len(parle): x = x * (10 ** (-20 / 20) / float(np.sqrt((parle ** 2).mean())))
    direct = _compresser(_filtrer(x, sr, [('passe-haut', 70, 0.707, 0)]), sr)
    radio = _filtrer(direct, sr, [('passe-haut', 210, 0.707, 0), ('passe-bas', 4600, 0.707, 0),
                                  ('cloche', 820, 1.7, 1.5), ('cloche', 1650, 1.1, 3.0)])
    radio = _saturer(radio)
    y = (1 - mouille) * direct + mouille * radio
    pic = float(np.abs(y).max()) if len(y) else 0
    return (y * (10 ** (-1 / 20) / pic) if pic > 0 else y).astype(np.float32)


def fichier(entree, sortie, niveau, ffmpeg='ffmpeg'):
    """applique l'effet à un fichier son (n'importe quel format que FFmpeg lit) et écrit un wav 16 bits mono"""
    with tempfile.TemporaryDirectory() as tmp:
        brut = pathlib.Path(tmp) / 'brut.wav'
        subprocess.run([ffmpeg, '-v', 'error', '-y', '-i', str(entree), '-ac', '1', '-c:a', 'pcm_s16le', str(brut)], check=True)
        with wave.open(str(brut), 'rb') as f:
            sr = f.getframerate(); x = np.frombuffer(f.readframes(f.getnframes()), dtype='<i2').astype(np.float64) / 32768
    y = appliquer(x, sr, niveau)
    with wave.open(str(sortie), 'wb') as f:
        f.setnchannels(1); f.setsampwidth(2); f.setframerate(sr)
        f.writeframes((np.clip(y, -1, 1) * 32767).astype('<i2').tobytes())


if __name__ == '__main__':
    if len(sys.argv) != 4 or sys.argv[3] not in NIVEAUX: print(__doc__); sys.exit(1)
    fichier(sys.argv[1], sys.argv[2], sys.argv[3])
    print(f'Effet « {NOMS[sys.argv[3]]} » : {sys.argv[2]}')
