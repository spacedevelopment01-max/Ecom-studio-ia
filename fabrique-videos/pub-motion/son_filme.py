"""Le son de la prise filmée : la pub sort des petits haut-parleurs de l'ordinateur, dans une vraie pièce, captée par le micro d'un téléphone tenu à la main.
  python son_filme.py <son de la pub.wav> <dossier des bruitages> <sortie.wav>"""
import pathlib, subprocess, sys, numpy as np
SR = 48000; rng = np.random.default_rng(11); T0, D = 1.70, 1.70 + 73.5 + 1.6; N = int(D * SR); BR = pathlib.Path(sys.argv[2])
def lire(f): return np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', str(f), '-ac', '2', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True).stdout, np.float32).reshape(-1, 2).T.astype(np.float64)
def filtre(x, af): return np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-f', 'f32le', '-ar', str(SR), '-ac', '2', '-i', '-', '-af', af, '-f', 'f32le', '-ac', '2', '-ar', str(SR), '-'], input=x.T.astype(np.float32).tobytes(), capture_output=True, check=True).stdout, np.float32).reshape(-1, 2).T.astype(np.float64)
def convolue(x, h): n = x.shape[1] + h.shape[1]; return np.fft.irfft(np.fft.rfft(x, n) * np.fft.rfft(h, n), n)[:, :x.shape[1]]
def pose(b, x, t, v): i = int(t * SR); x = x[:, :b.shape[1] - i]; b[:, i:i + x.shape[1]] += x * v
# les haut-parleurs de l'ordinateur : presque pas de graves, un peu de creux et de bosses, stéréo resserrée
p = lire(sys.argv[1]); m = p.mean(0, keepdims=True); p = m + (p - m) * .45; p = filtre(p, 'highpass=f=170:poles=2,highpass=f=120,equalizer=f=310:t=q:w=1.1:g=2.2,equalizer=f=760:t=q:w=1.4:g=-2.2,equalizer=f=1900:t=q:w=1.2:g=2.4,equalizer=f=4300:t=q:w=1.6:g=-2.0,equalizer=f=7600:t=q:w=1.3:g=1.8,lowpass=f=13500,acompressor=threshold=0.12:ratio=2.4:attack=4:release=110:makeup=1.5')
b = np.zeros((2, N)); pose(b, p, T0, 1.0)
q = np.arange(int(.42 * SR)) / SR; h = np.zeros((2, len(q)))   # la pièce : le bureau, le mur derrière, puis une queue courte
for c in range(2):
    for t, g in ((0, 1.0), (.0011 + .0002 * c, .34), (.0037 + .0006 * c, -.24), (.0083 - .0009 * c, .20), (.0146 + .0012 * c, .15), (.0229, -.11), (.0341 + .002 * c, .08)): h[c, int(t * SR)] += g
    z = rng.normal(0, 1, len(q)); z = np.convolve(z, np.ones(4) / 4, 'same'); h[c] += z * np.exp(-q / .085) * .030 * (q > .012)
b = convolue(b, h); t = np.arange(N) / SR
prox = np.interp(t, [0, 1.7, 4.3, 30, 37, 45, 52, 60, 66, 70, 75, 77.5], [.50, .56, 1, 1.02, 1.06, 1, .94, .95, 1.04, 1.0, .66, .60]); b *= prox * (1 + .02 * np.sin(6.283 * .23 * t))   # plus près, plus fort
def bruit(n): f = next(iter(sorted(BR.rglob(n + '.mp3')) + sorted(BR.rglob(n + '.wav')))); x = lire(f); return x / (np.abs(x).max() + 1e-9)
k = np.zeros((2, N)); pose(k, bruit('souris-1'), T0 - .03, .20)
r = rng.normal(0, 1, (2, N)); R = np.fft.rfft(r); f = np.fft.rfftfreq(N, 1 / SR); R *= np.where(f > 25, 1 / np.maximum(f, 25) ** .72, 0) * np.exp(-(f / 9000) ** 2); r = np.fft.irfft(R, N); r /= np.sqrt((r ** 2).mean()); fond = r * .0021   # le souffle de la pièce
g = rng.normal(0, 1, (2, N)); G = np.fft.rfft(g); G *= np.exp(-((f - 150) / 130) ** 2); g = np.fft.irfft(G, N); g /= np.sqrt((g ** 2).mean()); main = sum(a * np.exp(-((t - c) / l) ** 2) for c, l, a in ((.25, .10, .010), (2.1, .16, .007), (3.4, .14, .008), (23.6, .12, .004), (44.2, .13, .004), (72.7, .15, .007), (75.9, .10, .009), (76.55, .05, .02))); fond = fond + g * main   # la main qui bouge sur le téléphone
x = b * .55 + k + fond; x = filtre(x, 'highpass=f=85,acompressor=threshold=0.10:ratio=2.2:attack=12:release=260:makeup=1.6,lowpass=f=15000')[:, :N]; o = np.clip(t / .04, 0, 1) * np.clip((D - t) / .06, 0, 1); x *= o
f = pathlib.Path(sys.argv[3]); tmp = f.with_suffix('.brut.wav'); subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '2', '-i', '-', '-c:a', 'pcm_f32le', str(tmp)], input=x.T.astype(np.float32).tobytes(), check=True)
o = subprocess.run(['ffmpeg', '-hide_banner', '-i', str(tmp), '-af', 'ebur128=peak=true', '-f', 'null', '-'], capture_output=True, text=True).stderr; I = float(o.split('Integrated loudness:')[1].split('I:')[1].split('LUFS')[0]); subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', str(tmp), '-af', f'volume={-15.0 - I:.2f}dB,alimiter=limit=0.87:attack=2:release=60:level=false', '-c:a', 'pcm_s16le', str(f)], check=True); tmp.unlink(); print('avant', I, 'LUFS')
