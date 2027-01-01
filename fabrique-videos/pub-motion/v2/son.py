"""Le son de la pub 3D. Une musique libre de droits (« Virtual Rush », vitalezzz, licence CC0) accélérée à 160 temps par minute, la voix gratuite de Clap posée
sur les temps, quelques bruits secs. JAMAIS de bruit de vent, de souffle ni de montée : c'est la batterie qui porte les coupes.
  python son.py <sortie.wav> [<donnees-son.js>]      VOIX = dossier des voix ; MUSIQUE = la musique accélérée ; JOURNAUX = minutages des voix"""
import json, os, pathlib, re, subprocess, sys
import numpy as np
ICI = pathlib.Path(__file__).resolve().parent; K = ICI.parents[1] / 'kit/moteur/public'; S = 48000; FIN = 61.5; N = int(FIN * S); B = .375
def lire(f, filtre=None, de=0, d=None):
	o = subprocess.run(['ffmpeg', '-v', 'error', *(['-ss', str(de)] if de else []), *(['-t', str(d)] if d else []), '-i', str(f), *(['-af', filtre] if filtre else []), '-ac', '2', '-ar', str(S), '-f', 'f32le', '-'], capture_output=True, check=True).stdout; return np.frombuffer(o, np.float32).reshape(-1, 2).T.copy()
def pose(b, y, t, vol=1.0, ouv=.002, ferm=.03, pan=0.0):
	y = y * vol; a, z = max(1, int(ouv * S)), max(1, min(y.shape[1] // 2, int(ferm * S))); y[:, :a] *= np.linspace(0, 1, a); y[:, -z:] *= np.linspace(1, 0, z); y[0] *= min(1, 1 - pan); y[1] *= min(1, 1 + pan); i = int(round(t * S)); m = min(y.shape[1], b.shape[1] - i)
	if m > 0: b[:, i:i + m] += y[:, :m]
# ---------- la voix : (dossier, début de la phrase, instant dans le film, durée la plus longue acceptée)
PH = [('v2', 'Et si tes vidéos', .05, 1.75), ('v2', "Pas d'idée", 2.27, .62), ('v2', 'Pas le temps', 3.02, .62), ('v2', 'Pas envie', 3.77, 1.3), ('v2', 'Voici Clap', 5.73, .75), ('v2', 'Tu choisis un thème', 10.52, 1.2), ('v2', 'Tu choisis un style', 12.02, 1.2), ('v2', 'Et Clap fait', 13.50, 1.45),
	('v2', "L'idée", 15.03, .6), ('v2', 'Trouvée', 15.74, .6), ('v2', "L'histoire", 16.53, .6), ('v2', 'Écrite', 17.24, .6), ('v2b', 'Tous les faits', 18.02, .68), ('v2b', 'Vérifiés', 18.74, .65), ('v2', 'La voix', 19.53, .6), ('v2', 'Enregistrée', 20.24, .7), ('v2', 'Les images', 21.03, .6), ('v2', 'Créées', 21.74, .6), ('v2', 'La musique', 22.53, .6), ('v2', 'Calée', 23.24, .6, dict(k=1.0)),
	('v2', 'Les sous-titres', 24.03, .68), ('v2', 'Posés', 24.78, .6), ('v2', 'Le montage', 25.53, .7, dict(k=1.0)), ('v2', 'Terminé', 26.28, .6), ('v2', 'Et voilà', 27.05, .6), ('v2', 'Ta vidéo est prête', 27.76, 1.1), ('v2b', 'Et des kouizz', 30.12, .9, dict(de=.40, k=1.0)), ('v2', 'Des enquêtes', 31.17, .9), ('v2', 'Des dessins', 32.28, 1.05), ('v2', 'Des courses', 33.42, .65), ('v2', 'Et des histoires', 34.16, 1.6),
	('v2', 'Et la page', 36.28, .85), ('v2', 'Pulvérisée', 37.66, 1.0, dict(k=1.0)), ('v2', 'Trente-sept', 40.54, 1.0), ('v2', 'Cinquante', 42.04, 1.1), ('v2', 'Tout se fait', 43.52, 1.25), ('v2', 'Mac ou', 44.84, 1.3), ('v2', 'Et tu le paies', 46.54, 1.4),
	('v2c', 'Sans caméra', 48.78, .68), ('v2c', 'Sans micro', 49.53, .68), ('v2c', 'Sans montage', 50.28, .68), ('v2c', 'Sans prise', 51.03, 1.0), ('v2', 'Clap', 54.02, .5), ('v2', 'Tes vidéos se font', 54.58, 1.3), ('v2c', 'Alors', 57.06, 1.9, dict(plus=1))]
def phrases(d):
	L = [];
	for l in (pathlib.Path(os.environ['JOURNAUX']) / f'v-{d}.txt').read_text(encoding='utf-8').splitlines():
		m = re.match(r'\s*(\d+\.\d+)-\s*(\d+\.\d+) (.+)', l)
		if m: L.append((float(m[1]), float(m[2]), m[3].strip().replace('Clappe', 'Clap')))
	return L
def silence(f, z, ap):
	"""la vraie fin d'une phrase : si la voix parle encore à l'instant noté, on va jusqu'au premier silence (140 ms : plus long qu'un « t » ou un « p »), sans entrer dans la phrase suivante"""
	y = np.abs(lire(f, None, max(0, z - .05), max(.1, ap - z + .05))).max(0); n = int(.02 * S); e = np.array([np.sqrt((y[i:i + n] ** 2).mean()) for i in range(0, len(y) - n, n)]); c = e < .008
	for i in range(1, len(c) - 6):
		if c[i:i + 7].all(): return max(z, z - .05 + i * .02)
	return max(z, ap - .03)
def recolle(f, L):
	"""deux phrases notées bout à bout : la vraie frontière est le plus long silence autour de l'instant noté, pas l'instant lui-même"""
	L = [list(p) for p in L]; n = int(.01 * S); y = np.abs(lire(f)).max(0); e = np.sqrt((y[:len(y) // n * n].reshape(-1, n) ** 2).mean(1)) < .008
	for p, q in zip(L, L[1:]):
		if q[0] - p[1] > .05: continue
		a, z = int(max(p[0] + .1, p[1] - .25) * 100), int(min(q[1] - .1, q[0] + .5) * 100); m, i = (0, 0), a
		while i < z:
			j = i
			while j < len(e) and e[j]: j += 1
			m = max(m, (j - i, i)); i = j + 1
		if m[0] >= 10 and not p[1] - .05 <= m[1] / 100 <= p[1] + .05: print(f'frontière « {p[2][-18:]} | {q[2][:14]} » : {p[1]:.2f} devient {m[1] / 100:.2f} à {sum(m) / 100:.2f}'); p[1], q[0] = m[1] / 100, sum(m) / 100
	return [tuple(p) for p in L]
def voix():
	b = np.zeros((2, N), np.float32); J, X = {}, {}; R = []
	for d, q, t, mx, *o in PH:
		o = o[0] if o else {}
		if d not in J: J[d] = phrases(d); f = pathlib.Path(os.environ['VOIX']) / f'dix-{d}/voix_finale.wav'; X[d] = f; J[d] = recolle(f, J[d])
		if not J[d]: print('ABSENTE', d, q); continue
		L = [i for i, p in enumerate(J[d]) if p[2].startswith(q)]; assert L, (d, q); i = L[o.get('n', 0)]; a, z, _ = J[d][i]; z = J[d][i + o.get('plus', 0)][1]; i_ = i + o.get('plus', 0); av = J[d][i - 1][1] if i else 0; ap = J[d][i_ + 1][0] if i_ + 1 < len(J[d]) else z + .3; a = max(a - .035, (a + av) / 2 if i else 0) + o.get('de', 0); v_ = silence(X[d], z, ap); print(f'{d} : « {J[d][i_][2]} » va en vrai jusqu’à {v_:.2f} (noté {z:.2f})') if v_ > z + .05 else None; z = max(v_ + .03, min(z + .08, (z + ap) / 2 if ap > z else z))
		k = o.get('k') or max(1.12, min(1.42, (z - a) / mx)); y = lire(X[d], f'atempo={k:.4f},highpass=f=80,equalizer=f=220:t=q:w=1:g=-1.5,equalizer=f=3600:t=q:w=1.1:g=3,equalizer=f=9500:t=h:w=2000:g=1.5,acompressor=threshold=-24dB:ratio=3.4:attack=4:release=90:makeup=2', a, z - a); r = np.sqrt((y[np.abs(y) > .012] ** 2).mean()); y *= .21 / r * o.get('g', 1); pose(b, y, t, 1, .004, .03); R.append((round(t, 2), round(t + y.shape[1] / S, 2), round(k, 2), J[d][i][2]))
	return b, R
# ---------- la musique : D1 et D2, ses deux explosions, tombent à 6 s et à 37,5 s
D1, D2 = 23.254, 72.754
def musique():
	x = lire(os.environ['MUSIQUE']); b = np.zeros((2, N), np.float32); fx = .006; morceau = lambda de, a, z, v=1.0, f=.006: pose(b, x[:, int((de - fx) * S):int((de + z - a) * S)], a - fx if a else 0, v, fx, f) if a else pose(b, x[:, int(de * S):int((de + z) * S)], 0, v, .004, f)
	morceau(D1 - 6, 0, 6, 1.12); morceau(D1, 6, 24); morceau(D1 + 12, 24, 36.0, 1, .02); morceau(D2, 37.5, 60)
	q = lire(os.environ['MUSIQUE'], 'lowpass=f=240,lowpass=f=240', D2 - 1.5, 1.22); pose(b, q, 36.0, .55, .01, .05)   # la page blanche : la musique passe derrière un mur, puis se tait
	q = x[:, int((D2 + 22.5) * S):int((D2 + 24) * S)]; pose(b, q * np.exp(-3.6 * np.arange(q.shape[1]) / S), 60.0, 1, .003, .3); return b
def bruits():
	b = np.zeros((2, N), np.float32); G = {}
	def j(n, t, v, d=None, pan=0.0):
		if n not in G:
			f = next(iter(sorted((K / 'sons').glob(n + '.*')) + sorted((K / 'bruitages').rglob(n + '.*')))); y = lire(f); p = np.abs(y).max(0); a = int(np.argmax(p > p.max() * .22)); G[n] = y[:, max(0, a - 96):] / p.max()
		y = G[n]; y = y[:, :int(d * S)] if d else y; pose(b, y, t, v, .001, min(.4, (d or .3) * .5), pan)
	j('verre-brise-1', 2.67, .42, .7); [j('tic', 3.0 + i * .09375, .20 + .02 * i, None, .3 * (-1) ** i) for i in range(8)]; j('tampon', 4.52, .5); j('impact-fort-1', 6.0, .75); j('claque-2', 6.0, .55); j('cymbale-2', 6.0, .30, 1.6)
	t = .05
	while t < .92: j('tic', 10.5 + t, .30, None, .4 * np.sin(t * 40)); t += .042 + .05 * (t / .92) ** 2   # la machine à sous : des crans de plus en plus lents
	[j('tac', 10.5 + e, .34, None, p) for e, p in ((.56, -.5), (.66, .5), (.75, -.2), (.84, .3))]; j('ping', 11.44, .5); j('tampon', 11.44, .4); j('tampon', 12.95, .45); [j('bulle-s11', 13.56 + i * .1875, .26, None, .4 * (-1) ** i) for i in range(7)]; j('claque-2', 14.86, .5)
	j('interrupteur-1', 15.70, .5, .3); j('ping', 15.72, .30); j('machine-ecrire-1', 16.52, .26, .68); j('tampon', 17.23, .34); [j('tampon', 18.375 + i * .1875, .52, None, (i - 1) * .4) for i in range(3)]; [j('clic', 21.1 + i * .045, .20, None, -.6 + i * .08) for i in range(15)]; j('photo-1', 21.75, .34, .5)
	[j('tac', 24.0 + i * .13, .32, None, .3 * (-1) ** i) for i in range(6)]; j('tampon', 24.78, .36); [j('tac', 25.6 + i * .045, .15, None, -.6 + i * .09) for i in range(14)]; j('claque-2', 26.29, .40); j('petard-1', 27.72, .42); j('cymbale-2', 27.72, .20, 1.2); j('petard-2', 28.5, .24, None, .4)
	[j('bulle-s19', 30.75 + i * .1, .26, None, (i - 1) * .5) for i in range(3)]; [j('pop', 33.40 + .055 * i, .13, None, .6 * np.sin(i * 2.2)) for i in range(12)]; j('tonnerre-1', 34.22, .42, 1.7); [j('tic', 36.0 + i * .375, .26) for i in range(3)]
	j('vitre-brise-1', 37.5, .38, 1.2); j('impact-fort-1', 37.5, .75); j('cymbale-1', 37.5, .24, 1.6); j('tampon', 40.92, .3); j('tampon', 42.42, .3); j('tac', 44.98, .35, None, -.4); j('tac', 45.27, .35, None, .4); j('piece-tombe-1', 47.55, .40); j('pieces-1', 47.60, .40, 1.1)
	j('impact-fort-1', 54.0, .6); j('claque-2', 54.0, .55); j('cymbale-2', 54.0, .26, 1.6); j('pop', 56.36, .36); j('impact-fort-1', 60.0, .42); j('cymbale-2', 60.0, .28, 1.5); return b
def lisse(e, a, r):
	y, x = np.empty_like(e), 0.0
	for i, q in enumerate(e): x += (q - x) * (a if q > x else r); y[i] = x
	return y
def faire():
	v, R = voix(); m, f = musique(), bruits(); w = S // 200; e = np.sqrt((np.abs(v).max(0)[:N // w * w].reshape(-1, w) ** 2).mean(1)); d = np.interp(np.arange(N), np.arange(len(e)) * w, lisse(np.minimum(1, e / .10), .30, .030)); m *= .58 * (1 - .62 * d); f *= .60 * (1 - .50 * d); x = v + m + f
	p = sys.argv[1]; subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ac', '2', '-ar', str(S), '-i', '-', '-c:a', 'pcm_f32le', p + '.brut.wav'], input=x.T.astype(np.float32).tobytes(), check=True)
	o = subprocess.run(['ffmpeg', '-hide_banner', '-i', p + '.brut.wav', '-af', 'loudnorm=I=-13:TP=-1:LRA=7:print_format=json', '-f', 'null', '-'], capture_output=True, text=True).stderr; I = float(re.search(r'"input_i" : "(-?[\d.]+)"', o)[1]); g = -13 - I
	subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', p + '.brut.wav', '-af', f'volume={g}dB,alimiter=limit=0.84:attack=2:release=60:level=false', '-c:a', 'pcm_s16le', p], check=True); os.remove(p + '.brut.wav')
	for q in R: print(*q)
	if len(sys.argv) > 2:
		c = S // 60; n = N // c; E = np.sqrt((np.abs(v).max(0)[:n * c].reshape(-1, c) ** 2).mean(1)); E = np.clip(lisse(E / np.percentile(E[E > .03], 90), .7, .3), 0, 1.2); y = (m + f).mean(0); W = np.hanning(2048); F = np.fft.rfftfreq(2048, 1 / S); L = np.geomspace(45, 12000, 25); Q = np.zeros((n, 24))
		for i in range(n):
			s = y[max(0, i * c - 1024):i * c + 1024]; s = np.pad(s, (0, 2048 - len(s))); P = np.abs(np.fft.rfft(s * W)); Q[i] = [np.interp(np.linspace(L[k], L[k + 1], 6), F, P).max() for k in range(24)]
		Q = Q / (np.percentile(Q, 97, axis=0) + 1e-9); Q = np.clip(Q, 0, 1.15) ** .7; Q[1:] = np.maximum(Q[1:], Q[:-1] * .8); open(sys.argv[2], 'w').write('window.ENV=' + json.dumps([round(float(q), 2) for q in E]) + ';window.SPECTRE=' + json.dumps([[round(float(a), 2) for a in q] for q in Q]) + ';')
if __name__ == '__main__': faire()
