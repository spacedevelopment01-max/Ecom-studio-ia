"""Le son du film : la voix gratuite de Clap, la vraie voix de la vidéo du phare, les bruitages de Clap et la musique, calés à l'image près.
  python3 son.py <voix.wav brute> <vidéo du phare> <musique.wav> <sortie.wav> [--pistes <dossier>]"""
import json, pathlib, subprocess, sys
import numpy as np
K = pathlib.Path(__file__).resolve().parent.parent / 'kit/moteur/public'; R = 48000; DUREE = 33.0; N = int(DUREE * R); ICI = pathlib.Path(__file__).resolve().parent
def lire(f, filtre=None, de=0, d=None):
    o = subprocess.run(['ffmpeg', '-v', 'error', *(['-ss', str(de)] if de else []), *(['-t', str(d)] if d else []), '-i', str(f), *(['-af', filtre] if filtre else []), '-ac', '2', '-ar', str(R), '-f', 's16le', '-'], capture_output=True, check=True).stdout; return np.frombuffer(o, '<i2').reshape(-1, 2).T.astype(np.float32) / 32768
bus = lambda: np.zeros((2, N), np.float32)
def poser(b, y, t, v=1.0, pan=0.0, ouv=.004, ferm=.02):
    y = y.copy(); a, z = int(ouv * R), min(y.shape[1] // 2, int(ferm * R)); y[:, :a] *= np.linspace(0, 1, a); y[:, -z:] *= np.linspace(1, 0, z); y[0] *= min(1, 1 - pan); y[1] *= min(1, 1 + pan); i = int(t * R); n = min(y.shape[1], N - i)
    if n > 0: b[:, i:i + n] += y[:, :n] * v
C = json.loads(pathlib.Path(sys.argv[sys.argv.index('--reperes') + 1] if '--reperes' in sys.argv else ICI / 'reperes.json').read_text(encoding='utf-8')); VIT = C.get('vitesse', .93); voix, conte, bruit = bus(), bus(), bus()
SOIN = 'highpass=f=70,equalizer=f=170:t=q:w=1:g=1.8,equalizer=f=3400:t=q:w=1.2:g=1.6,atempo=' + str(VIT) + ',acompressor=threshold=-22dB:ratio=2.6:attack=8:release=140:makeup=1.5'
for a, z, t, _ in C['voix']:
    y = lire(sys.argv[1], SOIN, max(0, a - .045), z - a + .11); y *= .20 / (np.sqrt((y[np.abs(y) > .01] ** 2).mean()) + 1e-6); poser(voix, y, t - .045, 1.0, 0, .012, .05)
d = C['conteur']; poser(conte, lire(sys.argv[2], 'highpass=f=90', 0, d['duree']), d['a'], 1.0, 0, .02, .22); conte *= .19 / (np.sqrt((conte[np.abs(conte) > .012] ** 2).mean()) + 1e-6)
for nom, t, v, *r in C['bruits']:
    f = K / 'sons' / f'{nom}.wav'; f = f if f.exists() else next((K / 'bruitages').rglob(f'{nom}.*')); o = dict(zip(('pan', 'ton', 'de', 'duree'), r)); ton = o.get('ton') or 1; y = lire(f, f'asetrate=44100*{ton},aresample={R}' if ton != 1 else None, o.get('de') or 0, o.get('duree'))
    m = np.abs(y).max() + 1e-6; poser(bruit, y / m, t, v * .5, o.get('pan') or 0, .003, .06 if (o.get('duree') or 9) < 3 else .5)
mus = lire(sys.argv[3])[:, :N]; mus = np.pad(mus, ((0, 0), (0, N - mus.shape[1])))
# la musique s'efface sous les voix, en douceur
par = np.abs(voix).max(0) + np.abs(conte).max(0); w = int(.02 * R); e = np.repeat(par[:N // w * w].reshape(-1, w).max(1), w); e = np.pad(e, (0, N - len(e))) > .03; g = np.ones(N, np.float32); pas = 240; x = 1.0
for i in range(0, N, pas):
    c = C['sous_voix'] if e[i:i + int(.12 * R)].any() else 1.0; x += (c - x) * (.09 if c < x else .018); g[i:i + pas] = x
vol = np.interp(np.arange(N) / R, *zip(*C['musique'])); m = mus * g * vol; T = voix * C['fort_voix'] + conte * C['fort_conteur'] + bruit + m
out = pathlib.Path(sys.argv[4]); brut = out.with_suffix('.brut.wav')
def ecrire(f, y): subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(R), '-ac', '2', '-i', '-', '-c:a', 'pcm_s24le', str(f)], input=y.T.astype('<f4').tobytes(), check=True)
ecrire(brut, T * .7)
j = subprocess.run(['ffmpeg', '-hide_banner', '-i', str(brut), '-af', 'loudnorm=I=-14:TP=-1.2:LRA=11:print_format=json', '-f', 'null', '-'], capture_output=True, text=True).stderr; j = json.loads(j[j.rindex('{'):]); gain = -14 - float(j['input_i'])
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', str(brut), '-af', f'volume={gain:.2f}dB,alimiter=limit=0.84:attack=3:release=60:level=false', '-ar', str(R), '-c:a', 'pcm_s16le', str(out)], check=True); brut.unlink()
if '--pistes' in sys.argv:
    D = pathlib.Path(sys.argv[sys.argv.index('--pistes') + 1]); D.mkdir(exist_ok=True); [ecrire(D / f'{n}.wav', y) for n, y in (('voix', voix * C['fort_voix']), ('conteur', conte * C['fort_conteur']), ('bruits', bruit), ('musique', m))]
q = lambda y, a, z: round(float(20 * np.log10(np.sqrt((y[:, int(a * R):int(z * R)] ** 2).mean()) + 1e-6)), 1)
print('écart voix / musique (dB) :', [(t, _[:14], round(q(voix * C['fort_voix'], t, t + (z - a) / VIT) - q(m, t, t + (z - a) / VIT), 1)) for a, z, t, _ in C['voix']]); print('volume final', gain, 'dB ajoutés')
