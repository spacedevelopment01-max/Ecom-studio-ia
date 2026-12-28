"""Le son : une voix enregistrée au téléphone dans une pièce, les vrais bruits du bureau, la vidéo de Clap (petit haut-parleur, puis plein son), un fond discret.
  python3 son.py <plan.json> <voix.wav> <vidéo faite par Clap> <bruitages> <musique.mp3> <sortie.wav>"""
import json, pathlib, subprocess, sys
import numpy as np
SR = 48000; A = sys.argv; R = json.load(open(A[1])); P = R['phrases']; BR = pathlib.Path(A[4]); N = int(R['duree'] * SR); X0, X1 = R['extrait']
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
br = lambda n: (lambda x: x / (np.abs(x).max() + 1e-9))(lire(BR / f"{n.rsplit('-', 1)[0]}/{n}.mp3")); bruit = np.zeros(N)
clav = br('clavier-3'); g = lambda k, j=0: P[k]['groupes'][j]['debut']
pose(bruit, rampe(clav[:int((P[1]['debut'] + .30) * SR)], .05, .05), 0, .055); pose(bruit, br('souris-1'), P[1]['fin'] + .13, .30); pose(bruit, rampe(clav[int(1.0 * SR):int((1.0 + P[8]['fin'] - P[8]['debut'] - .45) * SR)], .05, .05), P[8]['debut'] + .5, .055)
bruit = piece(bruit, .5); chute = np.zeros(N); f = P[8]['fin']; pose(chute, br('assiette-casse-1'), f + .14, .50); pose(chute, br('chat-2'), f + .50, .24); bruit += piece(chute, .6)
pose(bruit, br('grenouille-1'), g(6) - .10, .20)
# la vidéo de Clap : d'abord dans le petit haut-parleur du téléphone, puis en plein
clip = lire(A[3], '-t', str(X1 - X0 + .1)); c = int(1.42 * SR); tel = piece(filtre(clip, 'highpass=f=420,lowpass=f=5200,equalizer=f=1800:t=q:w=1:g=5'), .5); k = .125 / niveau(clip); m = np.zeros(N); pose(m, rampe(np.concatenate([tel[:c] * k * 1.05, clip[c:int((P[6]['debut'] - X0) * SR)] * k]), .004, .04), X0)
fond = np.zeros(N); mu = lire(A[5]); mu /= niveau(mu); a, z = P[2]['debut'], P[5]['debut'] - .1; pose(fond, rampe(mu[:int((z - a) * SR)], .25, .30), a, .017); a = P[7]['debut'] - .1; pose(fond, rampe(mu[int(4 * SR):int((4 + f + .10 - a) * SR)], .3, .03), a, .017)
E = np.convolve(np.abs(voix), np.ones(4800) / 4800, 'same'); fond *= 1 - .35 * np.clip(E / .05, 0, 1); q = np.fft.rfft(rng.normal(0, 1, N)); fr = np.fft.rfftfreq(N, 1 / SR); piece_ = np.fft.irfft(q / np.maximum(fr, 60) ** .8, N); piece_ *= .0011 / piece_.std()
x = voix + bruit + m + fond + piece_; pathlib.Path(A[6]).with_suffix('.f32').write_bytes(x.astype(np.float32).tobytes()); b = str(pathlib.Path(A[6]).with_suffix('.f32')); src = ['-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', b]
def mesure(af): j = subprocess.run(['ffmpeg', '-hide_banner', *src, '-af', af + 'ebur128=peak=true', '-f', 'null', '-'], capture_output=True, text=True).stderr.split('Summary')[1]; return float(j.split('I:')[1].split('LUFS')[0])
G = 0.0
for _ in range(4): G += -14.0 - mesure(f'volume={G}dB,alimiter=limit=0.84:level=0:attack=2:release=60,')
subprocess.run(['ffmpeg', '-v', 'error', '-y', *src, '-af', f'volume={G}dB,alimiter=limit=0.84:level=0:attack=2:release=60', '-ac', '2', '-ar', str(SR), A[6]], check=True); pathlib.Path(b).unlink()
q = lambda x, a, z: 20 * np.log10(np.sqrt(np.mean(x[int(a * SR):int(z * SR)] ** 2)) + 1e-9); print('voix au-dessus du fond (dB) :', [round(q(voix, p['debut'], p['fin']) - q(fond + bruit + piece_, p['debut'], p['fin']), 1) for p in P], 'gain', round(G, 1))
