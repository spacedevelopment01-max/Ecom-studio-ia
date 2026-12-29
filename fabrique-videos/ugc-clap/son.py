"""Le son : une voix enregistrée au téléphone dans une pièce, les vrais bruits du bureau, la vidéo de Clap (petit haut-parleur, puis plein son), un fond discret.
  python3 son.py <plan.json> <voix.wav> <vidéo faite par Clap> <bruitages> <musique.mp3> <sortie.wav>"""
import json, pathlib, subprocess, sys
import numpy as np
SR = 48000; A = sys.argv; R = json.load(open(A[1])); P = R['phrases']; BR = pathlib.Path(A[4]); N = int(R['duree'] * SR); EX = R['extrait']; X0, X1 = EX or (N / SR, N / SR)
def lire(f, *av, af=None): return np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', *av, '-i', str(f), *(['-af', af] if af else []), '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True).stdout, np.float32).astype(np.float64)
def filtre(x, af): return np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-', '-af', af, '-f', 'f32le', '-ac', '1', '-ar', str(SR), '-'], input=x.astype(np.float32).tobytes(), capture_output=True, check=True).stdout, np.float32).astype(np.float64)
def pose(b, x, t, v=1.0):
    i = int(t * SR); d = max(0, -i); i = max(0, i); x = x[d:d + max(0, len(b) - i)]; b[i:i + len(x)] += x * v
def rampe(x, a=.004, z=.006): n, m = int(a * SR), int(z * SR); x = x.copy(); x[:n] *= np.linspace(0, 1, n); x[-m:] *= np.linspace(1, 0, m); return x
rng = np.random.default_rng(5)
def piece(x, mouille, duree=.22):
    """la petite pièce : quelques rebonds sur les murs et le bureau, puis une queue très courte"""
    h = np.zeros(int(duree * SR)); [h.__setitem__(int(t * SR), g) for t, g in ((.0021, .5), (.0083, .34), (.0127, -.28), (.0191, .22), (.0274, -.15))]; q = np.arange(len(h)) / SR; h += rng.normal(0, 1, len(h)) * np.exp(-q / .045) * .035 * (q > .012); n = len(x) + len(h); w = np.fft.irfft(np.fft.rfft(x, n) * np.fft.rfft(h, n), n)[:len(x)]; return x + mouille * w
niveau = lambda x: np.sqrt(np.mean(x[np.abs(x) > .01] ** 2) + 1e-12)
v = lire(A[2]); voix = np.zeros(N)
for p in P: pose(voix, rampe(filtre(v[int(p['de'] * SR):int(p['a'] * SR)], f"atempo={R['vitesse']}") if R['vitesse'] != 1 else v[int(p['de'] * SR):int(p['a'] * SR)]), p['debut'])
voix = filtre(piece(voix, .30), 'highpass=f=105,equalizer=f=420:t=q:w=1:g=1.5,equalizer=f=3000:t=q:w=1.1:g=3,lowpass=f=12500,acompressor=threshold=0.09:ratio=3.2:attack=4:release=90:makeup=2.2'); voix = voix[:N] * (.115 / niveau(voix))
br = lambda n: (lambda x: x / (np.abs(x).max() + 1e-9))(lire(BR / (f"{n}.mp3" if '/' in n else f"{n.rsplit('-', 1)[0]}/{n}.mp3"))); bruit = np.zeros(N)
S_ = R.get('sons')   # la liste des petits bruits d'une autre vidéo (plan.py) ; sinon, ceux de la première
for n, t, vol, de, dur in S_ or []: q = br(n)[int(de * SR):]; pose(bruit, rampe(q[:int(dur * SR)] if dur else q, .004, .03), t, vol)
if S_ is None:
  clav = br('clavier-3'); a, z = P[1]['debut'], P[1]['fin']
  pose(bruit, rampe(clav[:int((z - .15 - a) * SR)], .05, .05), a, .055); pose(bruit, br('souris-1'), z + .13, .30); a = P[7]['debut'] + .35; pose(bruit, rampe(clav[int(1.0 * SR):int(2.25 * SR)], .05, .05), a, .055)
bruit = piece(bruit, .5); SUITE = next((p['debut'] for p in P if p['debut'] >= X1 - .3), None)   # la phrase qui suit l'extrait
m = np.zeros(N)
if EX: clip = lire(A[3], '-t', str(X1 - X0 + .1)); pose(m, rampe(clip[:int((min(SUITE - .06, X1) - X0) * SR)] * .125 / niveau(clip), .004, .05), X0)   # l'extrait garde son vrai son
fond = np.zeros(N); mu = lire(A[5]); mu /= niveau(mu); pose(fond, rampe(mu[:int((X0 - .05) * SR)], .05, .25 if EX else .8), 0, .017)
if EX: a = SUITE - .1; pose(fond, rampe(mu[int(4 * SR):int((4 + R['duree'] - a) * SR)], .3, .4), a, .017)
E = np.convolve(np.abs(voix), np.ones(4800) / 4800, 'same'); fond *= 1 - .35 * np.clip(E / .05, 0, 1); q = np.fft.rfft(rng.normal(0, 1, N)); fr = np.fft.rfftfreq(N, 1 / SR); piece_ = np.fft.irfft(q / np.maximum(fr, 60) ** .8, N); piece_ *= .0011 / piece_.std()
if R.get('ambiance'):   # un bruit de lieu, très bas, bouclé en fondu (le roulement du train)
    n, vol = R['ambiance']; a = br(n); a = rampe(a / niveau(a), .5, .5); t = 0
    while t < R['duree']: pose(piece_, a, t, vol); t += len(a) / SR - .5
for a, z, k in R.get('doucement', []):   # la musique et le lieu s'effacent sous les mots qui comptent
    T = np.arange(N) / SR; c = 1 - (1 - k) * np.clip(np.minimum((T - a) / .25, (z - T) / .35), 0, 1); fond *= c; piece_ *= c
x = voix + bruit + m + fond + piece_; pathlib.Path(A[6]).with_suffix('.f32').write_bytes(x.astype(np.float32).tobytes()); b = str(pathlib.Path(A[6]).with_suffix('.f32')); src = ['-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', b]
def mesure(af): j = subprocess.run(['ffmpeg', '-hide_banner', *src, '-af', af + 'ebur128=peak=true', '-f', 'null', '-'], capture_output=True, text=True).stderr.split('Summary')[1]; return float(j.split('I:')[1].split('LUFS')[0])
G = 0.0
for _ in range(4): G += -14.0 - mesure(f'volume={G}dB,alimiter=limit=0.84:level=0:attack=2:release=60,')
subprocess.run(['ffmpeg', '-v', 'error', '-y', *src, '-af', f'volume={G}dB,alimiter=limit=0.84:level=0:attack=2:release=60', '-ac', '2', '-ar', str(SR), A[6]], check=True); pathlib.Path(b).unlink()
q = lambda x, a, z: 20 * np.log10(np.sqrt(np.mean(x[int(a * SR):int(z * SR)] ** 2)) + 1e-9); print('voix au-dessus du fond (dB) :', [round(q(voix, p['debut'], p['fin']) - q(fond + bruit + piece_, p['debut'], p['fin']), 1) for p in P], 'gain', round(G, 1))
