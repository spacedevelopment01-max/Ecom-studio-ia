"""Le son de la prise filmée : la pub sort des petits haut-parleurs de l'ordinateur, dans une vraie pièce, captée par le micro d'un téléphone tenu à la main.
  python son_filme.py <son de la pub.wav> <dossier des bruitages> <sortie.wav>"""
import json, os, pathlib, subprocess, sys, numpy as np
SR = 48000; rng = np.random.default_rng(11); G_ = json.loads(pathlib.Path(os.environ['TOURNAGE']).read_text()) if os.environ.get('TOURNAGE') else {}; T0, D = 0.0, G_.get('duree', 61.5) + 1.0; N = int(D * SR); BR = pathlib.Path(sys.argv[2])
def lire(f): return np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', str(f), '-ac', '2', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True).stdout, np.float32).reshape(-1, 2).T.astype(np.float64)
def filtre(x, af): return np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-f', 'f32le', '-ar', str(SR), '-ac', '2', '-i', '-', '-af', af, '-f', 'f32le', '-ac', '2', '-ar', str(SR), '-'], input=x.T.astype(np.float32).tobytes(), capture_output=True, check=True).stdout, np.float32).reshape(-1, 2).T.astype(np.float64)
def convolue(x, h): n = x.shape[1] + h.shape[1]; return np.fft.irfft(np.fft.rfft(x, n) * np.fft.rfft(h, n), n)[:, :x.shape[1]]
def pose(b, x, t, v): i = int(t * SR); x = x[:, :b.shape[1] - i]; b[:, i:i + x.shape[1]] += x * v
# les haut-parleurs de l'ordinateur : presque pas de graves, un peu de creux et de bosses, stéréo resserrée
p = lire(sys.argv[1]); net = filtre(p, 'highpass=f=70,lowpass=f=15000'); m = p.mean(0, keepdims=True); p = m + (p - m) * .45; p = filtre(p, 'highpass=f=120:poles=2,equalizer=f=310:t=q:w=1.1:g=2.2,equalizer=f=760:t=q:w=1.4:g=-2.2,equalizer=f=1900:t=q:w=1.2:g=2.4,equalizer=f=4300:t=q:w=1.6:g=-2.0,equalizer=f=7600:t=q:w=1.3:g=1.8,lowpass=f=13500,acompressor=threshold=0.12:ratio=2.4:attack=4:release=110:makeup=1.5')
b = np.zeros((2, N)); pose(b, p, T0, 1.0)
q = np.arange(int(.42 * SR)) / SR; h = np.zeros((2, len(q)))   # la pièce : le bureau, le mur derrière, puis une queue courte
for c in range(2):
    for t, g in ((0, 1.0), (.0011 + .0002 * c, .34), (.0037 + .0006 * c, -.24), (.0083 - .0009 * c, .20), (.0146 + .0012 * c, .15), (.0229, -.11), (.0341 + .002 * c, .08)): h[c, int(t * SR)] += g
    z = rng.normal(0, 1, len(q)); z = np.convolve(z, np.ones(4) / 4, 'same'); h[c] += z * np.exp(-q / .085) * .030 * (q > .012)
b = convolue(b, h); t = np.arange(N) / SR; d = np.zeros((2, N)); pose(d, net, T0, 1.0); b = b * G_.get('piece', .72) + d * G_.get('direct', .42)   # un vrai haut-parleur d'ordinateur, mais la batterie garde son coup
prox = np.interp(t, *G_.get('proche', ([0, .9, 2.3, 6, 6.35, 28, 37.45, 38.1, 54.4, 60.2, 61.5, 62.5], [.84, .96, 1, .98, 1.05, .98, 1.04, .97, 1.04, .96, .84, .72]))); b *= prox * (1 + .02 * np.sin(6.283 * .23 * t))   # plus près, plus fort
def bruit(n): f = next(iter(sorted(BR.rglob(n + '.mp3')) + sorted(BR.rglob(n + '.wav')))); x = lire(f); return x / (np.abs(x).max() + 1e-9)
k = np.zeros((2, N)); _ = 0 if T0 <= 0 else pose(k, bruit('souris-1'), T0 - .03, .20)
fond = 0   # aucun souffle, aucun frottement : le propriétaire n'en veut pas
x = b * .55 + k + fond; x = filtre(x, 'highpass=f=85,acompressor=threshold=0.10:ratio=2.2:attack=12:release=260:makeup=1.6,lowpass=f=15000')[:, :N]; o = np.clip(t / .04, 0, 1) * np.clip((D - t) / .06, 0, 1); x *= o
f = pathlib.Path(sys.argv[3]); tmp = f.with_suffix('.brut.wav'); subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '2', '-i', '-', '-c:a', 'pcm_f32le', str(tmp)], input=x.T.astype(np.float32).tobytes(), check=True)
o = subprocess.run(['ffmpeg', '-hide_banner', '-i', str(tmp), '-af', 'ebur128=peak=true', '-f', 'null', '-'], capture_output=True, text=True).stderr; I = float(o.split('Integrated loudness:')[1].split('I:')[1].split('LUFS')[0]); subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', str(tmp), '-af', f'volume={-15.0 - I:.2f}dB,alimiter=limit=0.87:attack=2:release=60:level=false', '-c:a', 'pcm_s16le', str(f)], check=True); tmp.unlink(); print('avant', I, 'LUFS')
