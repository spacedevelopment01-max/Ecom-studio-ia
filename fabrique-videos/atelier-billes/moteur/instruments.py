"""Les instruments virtuels, calculés en numpy (synthèse modale : chaque instrument = ses partiels réels, chacun avec sa
décroissance), la réverbération maison, le limiteur et la mesure de volume (LUFS, norme BS.1770 réécrite ici).

Le son est TOUJOURS joué depuis la timeline (musique.timeline), jamais depuis la physique : chaque note part à son
instant exact, au 1/48000 de seconde près, et sa résonance continue indépendamment de la bille.

Instruments : glockenspiel, xylophone, boite-a-musique, marimba, cloches, piano, kalimba, metal.
Réglages de chaque instrument : attaque (s), resonance (multiplie les durées de décroissance), volume, reverb (envoi),
octave (décalage conseillé).
"""
import math, wave
import numpy as np

SR = 48000

# ratio de fréquence, amplitude, décroissance relative (multipliée par la décroissance de base de la note)
INSTRUMENTS = {
    'glockenspiel': {'partiels': [(1, 1, 1), (2.756, .32, .45), (5.404, .14, .2), (8.933, .06, .1)],
                     'tau': (1.5, 600, .25), 'attaque': .0008, 'clic': .10, 'brillance': 1., 'octave': 1,
                     'resonance': 1., 'volume': .8, 'reverb': .18},
    'xylophone':    {'partiels': [(1, 1, 1), (3.0, .38, .35), (6.0, .1, .15), (9.8, .05, .08)],
                     'tau': (.32, 400, .45), 'attaque': .0006, 'clic': .22, 'brillance': .9, 'octave': 1,
                     'resonance': 1., 'volume': .9, 'reverb': .12},
    'boite-a-musique': {'partiels': [(1, 1, 1), (2.0, .08, .7), (5.93, .18, .25), (16.0, .05, .06)],
                     'tau': (1.2, 700, .3), 'attaque': .0005, 'clic': .07, 'brillance': 1., 'octave': 1,
                     'resonance': 1., 'volume': .85, 'reverb': .2, 'desaccord': .0012},
    'marimba':      {'partiels': [(1, .88, 1), (1, .12, 2.0), (4.0, .24, .16), (9.9, .05, .05)],
                     'tau': (.36, 300, .5), 'attaque': .0025, 'clic': .1, 'brillance': .55, 'octave': 0,
                     'resonance': 1., 'volume': 1., 'reverb': .12},
    'cloches':      {'partiels': [(.5, .35, 1.6), (1, 1, 1), (1.19, .32, .7), (1.5, .2, .55), (2.0, .3, .45),
                                  (2.66, .12, .3), (3.01, .08, .22)],
                     'tau': (2.2, 400, .25), 'attaque': .001, 'clic': .05, 'brillance': .7, 'octave': 0,
                     'resonance': 1., 'volume': .7, 'reverb': .25, 'desaccord': .0018},
    'piano':        {'partiels': [(k, 1 / k ** 1.1, 1 / (1 + .5 * (k - 1))) for k in range(1, 10)],
                     'tau': (1.1, 260, .55), 'attaque': .002, 'clic': .04, 'brillance': .4, 'octave': 0,
                     'resonance': 1., 'volume': .75, 'reverb': .15, 'inharmonie': .0004, 'deux_temps': True},
    'kalimba':      {'partiels': [(1, 1, 1), (5.95, .22, .22), (14.1, .05, .07)],
                     'tau': (.85, 350, .35), 'attaque': .0012, 'clic': .12, 'brillance': .7, 'octave': 1,
                     'resonance': 1., 'volume': .95, 'reverb': .16, 'glisse': .004},
    'metal':        {'fm': (1.414, 2.4), 'partiels': [(1, 1, 1), (2.32, .25, .4), (4.25, .12, .2)],
                     'tau': (1.0, 500, .3), 'attaque': .0007, 'clic': .09, 'brillance': 1., 'octave': 0,
                     'resonance': 1., 'volume': .75, 'reverb': .22},
}


def freq(n):
    return 440.0 * 2 ** ((n - 69) / 12)


def note(instrument, n, vel=0.8, graine=0, reglages=None):
    """une note isolée (mono, float64), de l'attaque à l'extinction complète"""
    P = dict(INSTRUMENTS[instrument]); P.update(reglages or {})
    f = freq(n)
    tau0, fref, expo = P['tau']
    tau = tau0 * (fref / f) ** expo * P['resonance']
    tau = float(np.clip(tau, .08, 6.0))
    dur = min(9.0, tau * max(p[2] for p in P['partiels']) * 6.5 + .05)
    N = int(dur * SR); t = np.arange(N) / SR
    rng = np.random.default_rng(graine)
    s = np.zeros(N)
    B = P.get('inharmonie', 0.0)
    for (ratio, a, tr) in P['partiels']:
        fr = f * ratio * math.sqrt(1 + B * ratio * ratio)
        if fr > SR * .45:
            continue
        ph = rng.uniform(0, 2 * math.pi)
        env = np.exp(-t / (tau * tr))
        if P.get('deux_temps'):        # piano : chute rapide puis tenue plus longue
            env = .7 * np.exp(-t / (tau * tr * .35)) + .3 * env
        # l'énergie des partiels aigus dépend de la force du coup
        a_eff = a * (vel ** (1 + .6 * math.log2(max(ratio, 1))))
        dsc = P.get('desaccord', 0)
        if dsc:
            s += a_eff * env * .5 * (np.sin(2 * math.pi * fr * (1 - dsc) * t + ph) + np.sin(2 * math.pi * fr * (1 + dsc) * t + ph))
        elif P.get('glisse') and ratio == 1:
            fi = fr * (1 + P['glisse'] * np.exp(-t / .03))
            s += a_eff * env * np.sin(2 * math.pi * np.cumsum(fi) / SR + ph)
        else:
            s += a_eff * env * np.sin(2 * math.pi * fr * t + ph)
    if 'fm' in P:                       # le timbre métallique : modulation de fréquence qui s'éteint vite
        rm, idx = P['fm']
        I = idx * vel * np.exp(-t / (tau * .25))
        s += .6 * np.exp(-t / tau) * np.sin(2 * math.pi * f * t + I * np.sin(2 * math.pi * f * rm * t))
    # le coup (mailloche, ongle, marteau) : bruit très bref, filtré
    m = min(N, int(.008 * SR))
    b = rng.standard_normal(m) * np.exp(-np.arange(m) / (.0011 * SR))
    k = max(1, int(8 * (1 - P['brillance'])))
    if k > 1:
        b = np.convolve(b, np.ones(k) / k, mode='same')
    s[:m] += b * P['clic'] * 4 * vel
    att = P['attaque']
    s *= .5 - .5 * np.cos(np.pi * np.minimum(1.0, t / att))
    s *= P['volume'] * vel * (440 / max(f, 200)) ** .2
    q = min(N, int(.04 * SR)); s[-q:] *= np.linspace(1, 0, q)
    return s


def reponse_reverb(t60=1.6, duree=None, graine=3, predelai=.018, couleur=5000):
    """réverbération maison : premières réflexions (8 échos) + queue de bruit qui s'éteint (T60), aigus adoucis"""
    duree = duree or t60 * 1.2
    n = int(duree * SR); t = np.arange(n) / SR
    rng = np.random.default_rng(graine)
    ir = rng.standard_normal((2, n)) * np.exp(-6.91 * t / t60)
    ir[:, :int(predelai * SR)] = 0
    for c in range(2):
        for _ in range(8):
            d = int(rng.uniform(.006, .045) * SR)
            ir[c, d] += rng.uniform(.6, 1.6) * rng.choice([-1, 1]) * 6
    F = np.fft.rfft(ir, axis=1); fr = np.fft.rfftfreq(n, 1 / SR)
    F *= 1 / (1 + (fr / couleur) ** 2) * (1 - np.exp(-(fr / 180) ** 2))
    ir = np.fft.irfft(F, n=n, axis=1)
    return ir / np.sqrt((ir ** 2).sum(axis=1, keepdims=True))


def convolution(x, h):
    n = len(x) + len(h) - 1
    N = 1 << (n - 1).bit_length()
    return np.fft.irfft(np.fft.rfft(x, N) * np.fft.rfft(h, N), N)[:len(x)]


# ---------------------------------------------------------------- volume (BS.1770-4) et limiteur
def _biquad(x, b, a):
    y = np.empty_like(x)
    b0, b1, b2 = b; a1, a2 = a[1], a[2]
    x1 = x2 = y1 = y2 = 0.0
    xl = x.tolist(); out = [0.0] * len(xl)
    for i, v in enumerate(xl):
        r = b0 * v + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2
        x2, x1, y2, y1 = x1, v, y1, r
        out[i] = r
    y[:] = out
    return y


def lufs(x):
    """volume intégré en LUFS d'un signal stéréo (2, n) à 48 kHz (pondération K, blocs de 400 ms, double seuil)"""
    b1, a1 = (1.53512485958697, -2.69169618940638, 1.19839281085285), (1, -1.69065929318241, .73248077421585)
    b2, a2 = (1.0, -2.0, 1.0), (1, -1.99004745483398, .99007225036621)
    k = np.stack([_biquad(_biquad(c, b1, a1), b2, a2) for c in x])
    bloc, pas = int(.4 * SR), int(.1 * SR)
    p2 = k ** 2
    cs = np.concatenate([np.zeros((p2.shape[0], 1)), np.cumsum(p2, axis=1)], axis=1)
    deb = np.arange(0, p2.shape[1] - bloc + 1, pas)
    z = (cs[:, deb + bloc] - cs[:, deb]) / bloc
    zs = z.sum(axis=0)
    l = -0.691 + 10 * np.log10(zs + 1e-20)
    g = zs[l > -70]
    if not len(g):
        return -70.0
    rel = -0.691 + 10 * np.log10(g.mean()) - 10
    g2 = zs[(l > -70) & (l > rel)]
    return float(-0.691 + 10 * np.log10(g2.mean()))


def pic_reel(x, sur=4):
    """pic réel (dBTP) estimé par suréchantillonnage x4 (interpolation par FFT)"""
    n = x.shape[1]
    F = np.fft.rfft(x, axis=1)
    y = np.fft.irfft(F, n=n * sur, axis=1) * sur
    return 20 * math.log10(np.max(np.abs(y)) + 1e-12)


def limiteur(x, plafond_db=-1.5, anticipation=.004, relache=.08):
    """limiteur à anticipation : gain = min glissant de plafond/|x|, relâché en douceur ; ne dépasse jamais le plafond"""
    plafond = 10 ** (plafond_db / 20)
    w = int(anticipation * SR)
    pic = np.max(np.abs(x), axis=0)
    g = np.minimum(1.0, plafond / np.maximum(pic, 1e-12))
    # minimum glissant sur la fenêtre d'anticipation (centré en avant)
    m = g.copy(); k = 1
    while k < w:
        m2 = m.copy(); m2[:-k] = np.minimum(m[:-k], m[k:]); m = m2; k *= 2
    # relâche : lissage exponentiel uniquement à la remontée (par blocs, vectorisé)
    a = math.exp(-1 / (relache * SR))
    out = m.copy()
    bl = 256
    prev = 1.0
    for i in range(0, len(m), bl):
        seg = m[i:i + bl]
        r = np.empty_like(seg)
        for j in range(len(seg)):
            prev = seg[j] if seg[j] < prev else a * prev + (1 - a) * seg[j]
            r[j] = prev
        out[i:i + bl] = r
    lis = np.convolve(out, np.ones(w) / w, mode='same') if w > 1 else out
    gfin = np.minimum(out, lis)
    return x * np.minimum(gfin, g)


def ecrire_wav(chemin, x):
    x = np.clip(x, -1, 1)
    with wave.open(str(chemin), 'wb') as w:
        w.setnchannels(x.shape[0]); w.setsampwidth(2); w.setframerate(SR)
        w.writeframes((x.T * 32767).astype('<i2').tobytes())


def lire_wav(chemin):
    with wave.open(str(chemin), 'rb') as w:
        d = np.frombuffer(w.readframes(w.getnframes()), dtype='<i2').astype(float) / 32767
        return d.reshape(-1, w.getnchannels()).T, w.getframerate()


def mixer(notes, duree, instrument='marimba', reglages=None, cible_lufs=-14.0, t60=1.6, panoramique=None,
          volume_accompagnement=.42):
    """notes = timeline['notes'] ; panoramique = {contact: -1..1} (position de l'obstacle à l'écran, facultatif).
    Rend le signal stéréo réglé à -14 LUFS, son volume mesuré et son pic réel."""
    P = dict(INSTRUMENTS[instrument]); P.update(reglages or {})
    N = int((duree + 2.5) * SR)
    sec = np.zeros((2, N))
    for j, n in enumerate(notes):
        i0 = int(round(n['t'] * SR))
        if i0 >= N:
            continue
        amp = n['vel'] * (1.0 if n['melodie'] else volume_accompagnement)
        s = note(instrument, n['note'], amp, graine=j * 13 + n['note'], reglages=reglages)
        pan = 0.0
        if panoramique and n.get('contact') is not None:
            pan = max(-1, min(1, panoramique.get(n['contact'], 0))) * .35
        if not n['melodie']:
            pan = .25 * ((n['note'] % 5) - 2) / 2
        gl, gr = math.cos((pan + 1) * math.pi / 4), math.sin((pan + 1) * math.pi / 4)
        fin = min(N, i0 + len(s))
        sec[0, i0:fin] += gl * s[:fin - i0]; sec[1, i0:fin] += gr * s[:fin - i0]
    ir = reponse_reverb(t60)
    hum = np.stack([convolution(sec[0], ir[0]), convolution(sec[1], ir[1])])
    mix = sec + P['reverb'] * 2.2 * hum
    q = int(.4 * SR); mix[:, -q:] *= np.linspace(1, 0, q) ** 2
    mix /= np.max(np.abs(mix)) + 1e-12
    gain = .3
    for _ in range(6):
        y = limiteur(mix * gain)
        L = lufs(y)
        if abs(L - cible_lufs) < .1:
            break
        gain *= 10 ** ((cible_lufs - L) / 20)
    return y, L, pic_reel(y)
