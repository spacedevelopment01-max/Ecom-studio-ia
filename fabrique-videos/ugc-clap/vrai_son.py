"""Le son d'une vidéo filmée par un pote : sa voix, tout près du téléphone, dans la vraie pièce ; le petit haut-parleur du téléphone qu'il montre ; le lieu ; presque pas de musique.
  python3 -B vrai_son.py <nom> <plan.json> <voix.wav> <vidéos de Clap> <bruitages> <musique.mp3> <sortie.wav>"""
import json, pathlib, subprocess, sys
import numpy as np
SR = 48000; rng = np.random.default_rng(5)
def lire(f, *av, af=None): return np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', *av, '-i', str(f), *(['-af', af] if af else []), '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True).stdout, np.float32).astype(np.float64)
def filtre(x, af): return np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-', '-af', af, '-f', 'f32le', '-ac', '1', '-ar', str(SR), '-'], input=x.astype(np.float32).tobytes(), capture_output=True, check=True).stdout, np.float32).astype(np.float64)
def pose(b, x, t, v=1.0): i = int(t * SR); d = max(0, -i); i = max(0, i); x = x[d:d + max(0, len(b) - i)]; b[i:i + len(x)] += x * v
def rampe(x, a=.004, z=.006): n, m = max(1, int(a * SR)), max(1, int(z * SR)); x = x.copy(); x[:n] *= np.linspace(0, 1, n); x[-m:] *= np.linspace(1, 0, m); return x
def piece(x, mouille, queue=.06, duree=.35):
    """les murs de la pièce : quelques rebonds, puis une queue courte (dehors : presque rien)"""
    h = np.zeros(int(duree * SR)); [h.__setitem__(int(t * SR), g) for t, g in ((.0034, .42), (.0079, .30), (.0131, -.26), (.0202, .20), (.0291, -.16), (.041, .11))]; q = np.arange(len(h)) / SR; b = rng.normal(0, 1, len(h)); b = np.convolve(b, np.ones(5) / 5, 'same'); h += b * np.exp(-q / queue) * .06 * (q > .010); n = len(x) + len(h)
    return x + mouille * np.fft.irfft(np.fft.rfft(x, n) * np.fft.rfft(h, n), n)[:len(x)]
niveau = lambda x: np.sqrt(np.mean(x[np.abs(x) > .01] ** 2) + 1e-12)
nom, fp, fv, V, BR, fm, so = sys.argv[1:8]; R = json.load(open(fp)); P = R['phrases']; N = int(R['duree'] * SR); g = lambda k, j=0: P[k]['groupes'][j]['debut']; fin = lambda k: P[k]['fin']; BR = pathlib.Path(BR); D = R['duree']
# le lieu : (mouillé, queue, bruit de fond, [ambiances]) ; les téléphones montrés : (vidéo de Clap, son instant, de, à) ; les petits bruits : (nom, instant, volume, début, durée)
clics = lambda k, j: [('souris-1', g(k, j) + .10 + .20 * n, .16, 0, 0) for n in range(3)]
LIEUX = {
 'fan': lambda: dict(piece=(.42, .065), fond=.0016, tel=[('v-objets', 3.2, P[2]['debut'] - .05, g(2, 2) - .04), ('v-duel', 1.0, P[6]['debut'] - .06, P[7]['debut'] - .06)], bruits=[*clics(4, 1), *clics(4, 3), ('clavier-3', g(4, 4) + .1, .035, .3, 1.0)]),
 'soeur': lambda: dict(piece=(.40, .06), fond=.0018, tel=[('v-lepourquoi', 1.0, g(4, 2) - .05, P[6]['debut'] - .06)], bruits=[('clavier-3', .3, .03, .3, 1.6), *clics(3, 1), *clics(3, 3)]),
 'dort': lambda: dict(piece=(.36, .055), fond=.0014, tel=[('v-dessin', 1.0, g(2, 4) - .05, P[3]['debut'] - .05), ('v-peur', 1.0, P[4]['debut'] - .05, g(4, 1) - .05)], bruits=[]),
 'coloc': lambda: dict(piece=(.34, .05), fond=.0020, tel=[('v-dossier', 1.0, g(3, 8) - .05, P[4]['debut'] - .05), ('v-pov', 1.0, P[4]['debut'] - .05, P[5]['debut'] - .05)], bruits=[*clics(3, 1), *clics(3, 2)]),
 'desert': lambda: dict(piece=(.10, .03), fond=.0012, vent=.0075, tel=[('v-etsi', 1.0, g(1, 2) - .05, P[2]['debut'] - .05), ('v-carte', 1.0, P[5]['debut'] - .05, P[6]['debut'] - .05)], bruits=[])}
LIEU = LIEUX[nom]()
v = lire(fv); voix = np.zeros(N)
for p in P: x = v[int(p['de'] * SR):int(p['a'] * SR)]; pose(voix, rampe(filtre(x, f"atempo={R['vitesse']}") if R['vitesse'] != 1 else x), p['debut'])
voix = filtre(piece(voix, *LIEU['piece']), 'highpass=f=130,equalizer=f=300:t=q:w=1:g=1.2,equalizer=f=2600:t=q:w=1:g=3.2,equalizer=f=6500:t=q:w=1.2:g=1.5,lowpass=f=11500,acompressor=threshold=0.08:ratio=3.5:attack=3:release=80:makeup=2.2')[:N]; voix *= .115 / niveau(voix)
br = lambda n: (lambda x: x / (np.abs(x).max() + 1e-9))(lire(BR / (f'{n}.mp3' if '/' in n else f"{n.rsplit('-', 1)[0]}/{n}.mp3"))); bruit = np.zeros(N)
for n, t, vol, de, dur in LIEU['bruits']: q = br(n)[int(de * SR):]; pose(bruit, rampe(q[:int(dur * SR)] if dur else q, .004, .03), t, vol)
bruit = piece(bruit, .5); tel = np.zeros(N)
for n, de, a, z in LIEU['tel']: x = lire(pathlib.Path(V) / f'{n}.mp4', '-ss', str(de), '-t', str(z - a), af='highpass=f=480,lowpass=f=6200,acompressor=threshold=0.1:ratio=4'); x = piece(x, .6); pose(tel, rampe(x * .0165 / niveau(x), .02, .06), a)
fond = np.zeros(N); mu = lire(fm); mu /= niveau(mu); k = int(D * SR); mu = np.tile(mu, k // len(mu) + 1)[:k]; pose(fond, rampe(mu, .6, 1.0), 0, .0085); E = np.convolve(np.abs(voix), np.ones(4800) / 4800, 'same'); fond *= 1 - .3 * np.clip(E / .05, 0, 1)
q = np.fft.rfft(rng.normal(0, 1, N)); fr = np.fft.rfftfreq(N, 1 / SR); lieu = np.fft.irfft(q / np.maximum(fr, 70) ** .75, N); lieu *= LIEU['fond'] / lieu.std()
if LIEU.get('vent'):   # le vent dans le micro du téléphone : un souffle grave qui va et vient
    w = np.fft.irfft(np.fft.rfft(rng.normal(0, 1, N)) / np.maximum(fr, 60) ** 1.1 * (fr > 90) * (fr < 1800), N); w /= w.std(); e = np.interp(np.arange(N) / SR, np.arange(0, D + 1, .45), np.clip(rng.gamma(2.2, .45, len(np.arange(0, D + 1, .45))), .25, 2.4)); lieu += w * e * LIEU['vent']
pose(lieu, rampe(rng.normal(0, 1, int(.05 * SR)) * np.exp(-np.arange(int(.05 * SR)) / 400) * .02), 0)   # le doigt sur le téléphone qui commence à filmer
x = voix + bruit + tel + fond + lieu; b = str(pathlib.Path(so).with_suffix('.f32')); pathlib.Path(b).write_bytes(x.astype(np.float32).tobytes()); src = ['-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', b]
def mesure(af): j = subprocess.run(['ffmpeg', '-hide_banner', *src, '-af', af + 'ebur128=peak=true', '-f', 'null', '-'], capture_output=True, text=True).stderr.split('Summary')[1]; return float(j.split('I:')[1].split('LUFS')[0])
G = 0.0
for _ in range(4): G += -14.0 - mesure(f'volume={G}dB,alimiter=limit=0.84:level=0:attack=2:release=60,')
subprocess.run(['ffmpeg', '-v', 'error', '-y', *src, '-af', f'volume={G}dB,alimiter=limit=0.84:level=0:attack=2:release=60', '-ac', '2', '-ar', str(SR), so], check=True); pathlib.Path(b).unlink()
q = lambda x, a, z: 20 * np.log10(np.sqrt(np.mean(x[int(a * SR):int(z * SR)] ** 2)) + 1e-9); print('voix au-dessus du reste (dB) :', [round(q(voix, p['debut'], p['fin']) - q(fond + bruit + lieu + tel, p['debut'], p['fin']), 1) for p in P], 'gain', round(G, 1))
