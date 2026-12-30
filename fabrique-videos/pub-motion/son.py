"""Le son de la pub 16:9 : la voix gratuite de Clap posée phrase par phrase, une musique composée ici (120 temps par minute), les bruitages de Clap.
  python son.py voix <env.json>                 la voix posée, et sa force soixante fois par seconde (elle anime l'onde et le micro)
  python son.py tout <sortie.wav>               le mixage fini, à -14 LUFS
VOIX = le dossier de la voix (voix_finale.wav)"""
import json, os, pathlib, subprocess, sys, tempfile
import numpy as np
ICI = pathlib.Path(__file__).resolve().parent; sys.path[:0] = [str(ICI.parent / 'kit/outils')]; DUREE = 73.5
src = (ICI.parent / 'pub-clap/musique.py').read_text(encoding='utf-8'); src = src[:src.index("P = Partition(); bq")].replace('DUREE = 33.2', f'DUREE = {DUREE + 1.0}').replace('__file__', repr(str(ICI.parent / 'pub-clap/musique.py'))); M = {}; exec(compile(src, 'musique', 'exec'), M)
R = M['R']; S = 48000; K = ICI.parent / 'kit/moteur/public'; n = int(DUREE * S)
# (début, fin dans la voix, instant dans le film)
VOIX = [(0.0, .91, .12), (.91, 2.62, 1.78), (2.80, 3.36, 4.55), (3.45, 4.0, 6.05), (4.14, 5.50, 7.62), (5.60, 7.35, 9.80), (7.50, 8.22, 12.11), (8.49, 9.50, 14.62), (9.81, 10.64, 17.08), (10.92, 12.08, 19.06), (12.20, 12.97, 20.62), (13.18, 13.97, 23.62), (13.97, 15.45, 25.55), (15.55, 16.67, 28.12), (16.83, 17.91, 30.62), (18.09, 18.78, 33.46), (19.09, 19.86, 34.98), (19.90, 21.12, 36.62), (21.12, 22.37, 38.42),
	(22.48, 22.90, 41.0), (23.17, 23.96, 41.92), (23.96, 25.12, 44.58), (25.38, 25.87, 46.10), (26.01, 26.64, 47.62), (26.72, 27.86, 49.20), (28.00, 29.01, 51.55), (29.22, 30.33, 54.25), (30.56, 31.92, 56.66), (31.92, 33.14, 58.06), (33.33, 34.74, 59.66), (34.92, 36.0, 63.05), (36.02, 37.32, 64.18), (37.50, 37.95, 67.48), (38.19, 39.53, 68.62)]
def lire(f, filtre=None, de=0, d=None, sr=S):
	o = subprocess.run(['ffmpeg', '-v', 'error', *(['-ss', str(de)] if de else []), *(['-t', str(d)] if d else []), '-i', str(f), *(['-af', filtre] if filtre else []), '-ac', '2', '-ar', str(sr), '-f', 'f32le', '-'], capture_output=True, check=True).stdout; return np.frombuffer(o, np.float32).reshape(-1, 2).T.copy()
def bruit(nom):
	L = sorted((K / 'bruitages').rglob(nom + '.*')) + sorted((K / 'sons').glob(nom + '.*')) + sorted((K / 'bruitages').rglob(nom + '-1.*')); L = [q for q in L if q.is_file()]; assert L, nom; return L[0]
def pose(b, y, t, vol=1.0, pan=0.0, ouv=.004, ferm=.04):
	y = y.copy(); a, z = max(1, int(ouv * S)), max(1, min(y.shape[1] // 2, int(ferm * S))); y[:, :a] *= np.linspace(0, 1, a); y[:, -z:] *= np.linspace(1, 0, z); y[0] *= min(1, 1 - pan); y[1] *= min(1, 1 + pan); i = int(t * S)
	if i < 0: y = y[:, -i:]; i = 0
	m = min(y.shape[1], b.shape[1] - i)
	if m > 0: b[:, i:i + m] += y[:, :m] * vol
def voix():
	x = lire(pathlib.Path(os.environ['VOIX']) / 'voix_finale.wav', 'highpass=f=75,equalizer=f=3400:t=q:w=1.2:g=1.8,acompressor=threshold=-22dB:ratio=2.6:attack=8:release=140:makeup=1.5'); v = np.zeros((2, n), np.float32)
	for a, z, t in VOIX: pose(v, x[:, int(a * S):int(z * S)], t, 1.0, 0, .008, .03)
	return v * (.19 / np.sqrt((v[np.abs(v) > .012] ** 2).mean()))
def env(f):
	v = np.abs(voix()).max(0); w = S // 60; e = np.sqrt((v[:len(v) // w * w].reshape(-1, w) ** 2).mean(1)); e = e / np.percentile(e[e > .02], 96); y, x = [], 0.0
	for q in e: x += (min(1.15, q) - x) * (.65 if q > x else .28); y.append(round(float(x), 3))
	json.dump(y, open(f, 'w')); print('force de la voix :', len(y))
# ---------------------------------------------------------------- la musique
B = .5
def musique():
	poser, corde, nappe, basse, grosse, frappe, cymb, boum, montee, filtre, bus = (M[k] for k in ('poser', 'corde', 'nappe', 'basse', 'grosse', 'frappe', 'cymb', 'boum', 'montee', 'filtre', 'bus')); rng = np.random.default_rng(11)
	P, bq = M['Partition'](), M['Banque'](); sec, doux, bat, eff = bus(), bus(), bus(), bus()
	for q in (('piano', 'piano', -.1, .8, .3), ('cel', 'celesta', .25, .5, .45), ('cordes', 'cordes', 0, .55, .35), ('viole', 'violoncelle', -.2, .55, .35), ('harpe', 'harpe', .3, .45, .35), ('cuivres', 'cuivres', .1, .40, .25), ('timb', 'timbales', 0, .8, .3)): P.piste(*q)
	F, Co, Dm, Bb, Am, Gm = [41, 53, 57, 60, 65], [36, 52, 55, 60, 64], [38, 53, 57, 62, 65], [34, 53, 58, 62, 65], [33, 52, 57, 60, 64], [31, 50, 55, 58, 62]
	def scie(m, d, br=2200, lar=.10):   # un son de synthèse brillant et court, deux voix écartées
		f = M['hz'](m); t = np.arange(int(d * R)) / R; Y = []
		for j in (-1, 1): Y.append(sum(np.sin(2 * np.pi * f * 2 ** (j * lar / 12) * h * t + h * j) / h / (1 + (f * h / br) ** 2) * np.exp(-t * h * .9) for h in range(1, int(min(24, 9000 / f)) + 1)))
		return np.stack(Y) * np.minimum(1, t / .004) * np.minimum(1, (d - t) / .05) * .5
	def coup(t, A, v=1.0, d=.42):   # un accord frappé, sec
		for m in A[1:]: poser(sec, scie(m, d, 3200), t, .20 * v); P.n('cuivres', t, d * .9, m, .55 * v); P.n('piano', t, d, m, .5 * v)
		poser(sec, basse(A[0] if A[0] >= 34 else A[0] + 12, d), t, .5 * v); poser(bat, grosse(), t, .85 * v); poser(bat, frappe(), t, .25 * v, .1)
	def crash(t, v=.10, d=1.6): poser(eff, filtre(rng.standard_normal((2, int(d * R))), 5000) * np.exp(-np.arange(int(d * R)) / R * (4.2 / d)), t, v)
	def rythme(a, z, gr=.62, cl=.30, ch=.07, dbl=False, sans=()):
		k = 0; t = a
		while t < z - .02:
			if not any(x <= t < y for x, y in sans):
				poser(bat, grosse(), t, gr)
				if k % 2: poser(bat, frappe(), t, cl, .05)
				poser(bat, cymb(.045), t + B / 2, ch, .25)
				if dbl: poser(bat, cymb(.02), t + B / 4, ch * .5, -.3); poser(bat, cymb(.02), t + 3 * B / 4, ch * .55, -.3)
			k += 1; t = a + k * B
	def ligne(a, z, suite, pas=2.0, v=.36, arp=.20, nap=.20, br=2000, haut=12):
		k = 0; t = a
		while t < z - .02:
			A = suite[k % len(suite)]; d = min(pas, z - t); g = A[0] + (12 if A[0] < 34 else 0)
			for j, (q, l, o) in enumerate(((0, .34, 0), (.75, .2, 0), (1.0, .2, 12), (1.5, .34, 0), (2.5, .2, 0), (3.0, .3, 7), (3.5, .2, 12))):
				if q * B < d - .05: poser(sec, basse(g + o if o != 7 else A[0] + 12 + (0 if A[0] > 33 else 12), l), t + q * B, v)
			if nap: poser(doux, nappe([m for m in A[1:]], d - .05, br * .55, .06, .25), t, nap)
			mo = [1, 2, 3, 4, 3, 2, 4, 3]
			for j in range(int(round(d / (B / 4)))): poser(sec, corde(A[mo[(j + k * 3) % 8]] + haut, .5, 1.5), t + j * B / 4, arp * (1.0 if j % 4 == 0 else .62), -.35 if j % 2 else .35)
			k += 1; t = a + k * pas
	def air(a, N_, v=.5, inst='cel'):   # (temps, durée en temps, note)
		for q, d, m in N_:
			t = a + q * B; P.n(inst, t, d * B * 1.1, m, v)
			if inst == 'cel': poser(sec, scie(m - 12, min(.6, d * B), 2600, .12), t, .10)
	# 0. le mur de vidéos : ça démarre fort, puis tout est aspiré
	coup(0.0, [38, 53, 57, 62, 65], 1.0); coup(.75, [34, 53, 58, 62, 65], .8, .3); poser(sec, basse(38, .3), .5, .4); crash(0.0, .09, 1.2)
	for t in (.5, 1.0): poser(bat, grosse(), t, .7); poser(bat, frappe(), t, .22, .1)
	for j in range(5): poser(bat, cymb(.012, 5200), .25 + .25 * j, .09, .3 if j % 2 else -.3)
	poser(eff, montee(.55, 900, 7000), 1.05, .20)
	# 1. la page blanche : presque rien
	poser(doux, nappe([41, 53, 60], 2.9, 420, .5, .3), 1.6, .30)
	for q, m in ((1.75, 76), (2.5, 72), (3.25, 69)): P.n('cel', q, 1.4, m, .40); P.n('piano', q, 1.4, m - 24, .26)
	poser(eff, montee(1.5, 300, 5000), 3.0, .12)
	# 2. les trois excuses : un coup, puis un petit motif moqueur
	for t, A, N_ in ((4.5, Dm, (74, 72, 69)), (6.0, Co, (72, 71, 67)), (7.5, Bb, (70, 69, 65))):
		coup(t, A, 1.0)
		for j, m in enumerate(N_): P.n('piano', t + .5 + j * .25, .22, m, .42); poser(sec, corde(m - 12, .3, 1.4), t + .5 + j * .25, .30)
	for j in range(12): poser(bat, cymb(.012, 5200), 6.0 + 1.5 * (j / 12) ** .72, .10 + .006 * j, .3 if j % 2 else -.3)
	P.n('piano', 9.0, .3, 58, .4); poser(sec, basse(34, .4), 9.0, .35)
	# 3. et si… : une note par rebond, et l'air qui se remplit
	poser(doux, nappe([53, 60, 65, 69], 2.5, 1300, 1.6, .04), 9.6, .36); poser(eff, montee(1.75, 350, 9000), 10.6, .26)
	for t, m in ((10.12, 65), (10.5, 67), (10.86, 69), (11.12, 72), (11.38, 74), (11.66, 77), (12.0, 81)): poser(sec, corde(m, .7, 1.8), t, .42); P.n('harpe', t, .9, m, .55); P.n('cel', t, .6, m + 12, .30)
	for j in range(12): poser(bat, frappe(), 11.6 + .73 * j / 12, .03 + .014 * j)
	# 4. le clap claque : tout démarre
	def depart(t, A=F, v=1.0): poser(eff, boum(1.8), t, .75 * v); crash(t, .13 * v, 2.0); coup(t, A, 1.05 * v, .7); P.n('timb', t, 1.0, 41, .75 * v)
	depart(12.5); S1 = [F, Co, Dm, Bb]
	rythme(12.5, 20.5, sans=((19.5, 20.0),)); ligne(12.5, 19.5, S1); coup(20.0, F, .9, .4)
	air(12.5, ((0, .5, 81), (.75, .5, 84), (1.5, 1, 89), (3, .5, 86), (3.5, .5, 84)), .55); air(14.5, ((0, .75, 79), (.75, .75, 81), (1.5, 1, 84), (3, .5, 81), (3.5, .5, 79)), .45); air(16.5, ((0, .75, 77), (.75, .75, 79), (1.5, 1, 81), (3, 1, 84)), .45); air(18.5, ((0, .5, 82), (.75, .5, 81), (1.5, .5, 77)), .45)
	# 5. l'idée, l'histoire
	rythme(20.5, 28.0, .55, .24, .06); ligne(20.5, 28.0, [Dm, Bb, F, Co], v=.32, arp=.17, nap=.18); crash(20.98, .06); air(20.98, ((0, .4, 77), (.25, .4, 81), (.5, .4, 84), (.75, 1.2, 89)), .55)
	for t in (26.0, 26.5, 27.0): P.n('cel', t, .5, {26.0: 84, 26.5: 86, 27.0: 89}[t], .6); P.n('harpe', t, .5, {26.0: 72, 26.5: 74, 27.0: 77}[t], .5)
	# 6. la voix : la musique se fait toute petite
	rythme(28.0, 30.5, .42, .0, .05); ligne(28.0, 30.0, [Bb], pas=2.5, v=.26, arp=.10, nap=.12, br=1200); poser(eff, montee(.5, 500, 8000), 30.0, .12)
	# 7. les images, la musique, les sous-titres : une note de plus à chaque calque, puis l'orchestre arrive avec le mot « musique »
	rythme(30.5, 36.0, .55, .24, .06); ligne(30.5, 33.5, [F, Co], pas=1.5, v=.32, arp=.16, nap=.16)
	for j, m in enumerate((65, 69, 72, 77, 81, 84)): poser(sec, corde(m, .8, 1.8), 30.5 + j * .25, .36, -.4 + .16 * j); P.n('harpe', 30.5 + j * .25, .8, m, .5)
	ligne(33.5, 36.5, [Dm, Bb], pas=1.5, v=.38, arp=.22, nap=.26); crash(33.5, .09); rythme(33.5, 36.0, .15, .1, .05, True)
	for t, A in ((33.5, [74, 77, 81]), (35.0, [74, 77, 82])):
		for m in A: P.n('cordes', t, 1.45, m, .62)
	air(33.5, ((0, .5, 81), (.5, .5, 84), (1, .5, 86), (1.5, 1.4, 89), (3, .5, 86), (3.5, .5, 84), (4, 1, 82), (5, 1, 81)), .5); poser(eff, montee(.5, 500, 9000), 36.0, .14)
	# 8. le montage : ça accélère jusqu'au bout de la ligne
	coup(36.5, Dm, .8); rythme(36.5, 39.5, .62, .28, .07, True); ligne(36.5, 40.0, [Dm, Bb, F, Co], pas=1.0, v=.36, arp=.22, nap=.2)
	for j in range(28): poser(bat, frappe(), 38.5 + 1.5 * j / 28, .03 + .009 * j, .1); 
	for j in range(12): P.n('cordes', 38.5 + j * .125, .13, (65, 67, 69, 72, 74, 76, 77, 79, 81, 84, 86, 88)[j], .35 + .03 * j)
	poser(eff, montee(2.2, 300, 9500), 37.8, .26)
	# 9. et voilà : on respire, large et chaud
	depart(40.5, F, .85)
	for t, A, d in ((40.5, [53, 60, 65, 69, 72, 77], 2.0), (42.5, [58, 62, 65, 70, 74, 77], 1.0), (43.5, [55, 60, 64, 67, 72, 76], 1.0)):
		for m in A: P.n('cordes', t, d * .98, m, .55)
		poser(doux, nappe(A[:4], d, 1500, .05, .3), t, .34)
	air(41.0, ((0, .5, 84), (.5, .5, 86), (1, 1.5, 89), (3, .5, 88), (3.5, .5, 86), (4, 1, 84), (5, 1, 79)), .5); 
	for t in (40.5, 41.0, 41.5, 42.0, 42.5, 43.0, 43.5): P.n('piano', t, .5, {40.5: 41, 42.5: 46, 43.5: 48}.get(t, 53), .4)
	for j in range(8): poser(bat, frappe(), 44.0 + j * .0625, .05 + .02 * j)
	poser(eff, montee(.9, 500, 9000), 43.6, .16)
	# 10. quatre genres, quatre musiques
	crash(44.5, .10); rythme(44.5, 46.0, .6, .28, .07); ligne(44.5, 46.0, [F], pas=1.5, v=.34, arp=.14, nap=.1)
	for j, m in enumerate((77, 81, 84, 81, 86, 84, 81, 84, 77, 81, 84, 89)): P.n('cel', 44.5 + j * .125, .2, m, .6 if j % 2 == 0 else .4); poser(sec, corde(m - 12, .3, 2), 44.5 + j * .125, .26)
	coup(46.0, Co, .9); rythme(46.0, 47.5, .5, .0, .0)
	for j in range(12): poser(bat, cymb(.012, 5200), 46.0 + j * .125, .13 if j % 4 == 0 else .07, .3 if j % 2 else -.3); poser(sec, basse(36 + (0, 0, 3, 0, 4, 0, 7, 0, 4, 0, 3, 0)[j], .11), 46.0 + j * .125, .34)
	for t, m in ((46.0, 64), (46.5, 67), (47.0, 70)): P.n('cuivres', t, .3, m, .5); P.n('cuivres', t, .3, m + 5, .45)
	coup(47.5, Gm, .8, .5)
	for q, m in ((0, 43), (.5, 46), (1, 49), (1.5, 48), (2, 46), (2.5, 42)): poser(sec, basse(m, .24), 47.5 + q * B, .42); P.n('viole', 47.5 + q * B, .28, m + 12, .5)
	for q, m in ((.5, 70), (.75, 73), (1.5, 74), (2.25, 73), (2.5, 66)): P.n('piano', 47.5 + q * B, .35, m, .5)
	for j in range(6): poser(bat, cymb(.02), 47.5 + .25 * j + (.04 if j % 2 else 0), .06)
	poser(eff, boum(1.9), 49.0, .8); poser(doux, nappe([26, 38, 39], 1.7, 260, .05, .1), 49.0, .55)
	for m in (74, 75, 80, 81): P.n('cordes', 49.05, 1.8, m, .30); P.n('cordes', 50.0, .9, m + 5, .42)
	poser(eff, montee(.95, 250, 8000), 50.0, .24)
	# 11. le grand final : le même air, avec tout l'orchestre
	depart(51.0, F, 1.0); S2 = [F, Co, Dm, Bb]; rythme(51.0, 62.0, .66, .32, .075, True); ligne(51.0, 62.0, S2, v=.38, arp=.21, nap=.24, br=2400)
	for k, A in enumerate((F, Co, Dm, Bb, F, Co)):
		t = 51.0 + 2 * k
		for m in A[2:]: P.n('cordes', t, min(1.96, 62.3 - t), m + 12, .48)
	air(51.0, ((0, .5, 81), (.75, .5, 84), (1.5, 1, 89), (3, .5, 86), (3.5, .5, 84), (4, .75, 79), (4.75, .75, 81), (5.5, 1, 84), (7, .5, 81), (7.5, .5, 79), (8, .75, 77), (8.75, .75, 81), (9.5, 1, 86), (11, .5, 84), (11.5, .5, 81), (12, .75, 82), (12.75, .75, 86), (13.5, 1, 89), (15, 1, 86), (16, .5, 84), (16.75, .5, 86), (17.5, 1, 89), (19, .5, 86), (19.5, .5, 84), (20, 1, 84)), .5)
	for t in (54.0, 56.5, 59.5): crash(t, .09)
	poser(eff, boum(1.2), 60.0, .35)
	# 12. la page blanche revient : le silence du début, puis ça éclate
	poser(doux, nappe([41, 53, 60], 2.6, 420, .3, .3), 62.5, .30)
	for q, m in ((62.75, 77), (63.5, 76), (64.25, 72)): P.n('cel', q, 1.4, m, .42); P.n('piano', q, 1.4, m - 24, .28)
	poser(eff, montee(1.0, 250, 9500), 64.42, .34)
	for j in range(16): poser(bat, frappe(), 64.6 + .78 * j / 16, .03 + .012 * j)
	poser(eff, boum(1.8), 65.42, .8); crash(65.42, .13, 2.0)
	for m in (50, 57, 62, 65, 69, 74, 77): P.n('cordes', 65.42, 1.3, m, .55); P.n('cuivres', 65.42, 1.2, m - 0, .35)
	for j in range(12): P.n('harpe', 65.45 + j * .07, .5, (62, 65, 69, 74, 77, 81, 86, 89, 93, 89, 86, 81)[j], .45)
	y = montee(.75, 300, 9000); poser(eff, y, 66.65, .24)
	# 13. clap
	depart(67.5, F, 1.05); rythme(67.5, 71.5, .60, .28, .07); ligne(67.5, 71.5, [F, Bb, Co, Co], pas=1.0, v=.36, arp=.19, nap=.22)
	air(67.5, ((0, .5, 81), (.75, .5, 84), (1.5, 1, 89), (3, .5, 86), (3.5, .5, 84), (4, 1, 82), (5, 1, 86), (6, 1, 84), (7, 1, 88)), .52); depart(71.5, [41, 53, 57, 60, 65, 69], .85)
	for m in (53, 60, 65, 69, 72, 77): P.n('cordes', 71.5, 2.2, m, .5); P.n('piano', 71.5, 2.2, m, .5)
	poser(doux, nappe([53, 60, 65, 69], 1.6, 1500, .03, .7), 71.5, .4)
	for j, m in enumerate((77, 81, 84, 89, 93)): P.n('cel', 71.5 + j * .125, 1.6, m, .5)
	N = M['N']; D = N / R; y = M['jouer'](P, bq, D)[:, :N]; y = np.pad(y, ((0, 0), (0, N - y.shape[1]))); y = y / (np.percentile(np.abs(y), 99.95) + 1e-6) * .62
	# la grosse caisse creuse un peu le reste : c'est ce qui fait « respirer » la musique
	q = np.abs(bat).max(0); w = int(.01 * R); q = np.repeat(q[:N // w * w].reshape(-1, w).max(1), w); q = np.pad(q, (0, N - len(q))); e, x = np.ones(N, np.float32), 1.0
	for i in range(0, N, w): c = 1 - .38 * min(1, q[i] / .6); x += (c - x) * (.8 if c < x else .10); e[i:i + w] = x
	m = (y * .95 + sec * .80 + doux) * e + bat * .85 + eff * .9; m = m + .20 * M['reverb'](sec + doux * .6 + bat * .06, 1.6)[:, :N]; m = filtre(m, 28); return np.tanh(m / np.percentile(np.abs(m), 99.8) * .92)
# ---------------------------------------------------------------- les bruitages : (instant, nom, volume, options)
def sons():
	L = []; a = lambda t, nom, v, **o: L.append((t, nom, v, o))
	a(0.0, 'impact-sourd', .55); a(0.0, 'whoosh', .5, ton=1.2); a(1.22, 'whoosh', .85, ton=.75); a(1.6, 'pop', .8, ton=.7)
	for i in range(17): a(1.86 + .034 * i, 'tic', .34, ton=.62)
	a(2.4, 'whoosh', .5, ton=.7); a(4.18, 'passage', .8); a(4.5, 'impact-sourd', .9); a(5.02, 'electricite', .5, duree=.35, ferm=.1); a(5.32, 'tac', .8, ton=.7); a(5.34, 'ressort', .35, duree=.5)
	a(5.92, 'whoosh', .7); a(6.02, 'tampon', .5)
	for i in range(9): a(6.05 + 1.35 * (i / 9) ** .7, 'tac', .38 + .03 * i, ton=1.2 + .05 * (i % 2), pan=.3)
	a(7.42, 'whoosh', .7, ton=1.15); a(7.54, 'pop', .8, ton=.7); a(8.08, 'whoosh', .35, ton=1.4); a(8.4, 'whoosh', .4, ton=1.25); a(8.78, 'whoosh', .35, ton=1.4); a(9.40, 'glissade', .4, duree=.4)
	for i, t in enumerate((10.12, 10.5, 10.86, 11.12, 11.38, 11.66)): a(t, 'pop', .62, ton=.8 + .08 * i, pan=-.2 + .1 * i)
	a(11.88, 'whoosh', .8, ton=1.1); a(12.07, 'pop', .7, ton=.6)
	for t in (12.5, 67.5): a(t, 'bois-choc-2', 2.0, ton=1.05); a(t, 'claquer-doigts-1', 1.0, ton=.8); a(t, 'impact-fort', .8, duree=1.2, ferm=.6); a(t + .02, 'tampon', 1.0)
	a(12.84, 'whoosh', .6); a(14.12, 'passage', .8); 
	for i in range(9): a(14.6 + 1.0 * (i / 9) ** 1.5, 'tic', .5, ton=1.3, pan=.4 - .1 * i)
	a(16.34, 'clic', 1.0); a(16.42, 'pop', .6); a(16.8, 'whoosh', .7, ton=1.2)
	for i in range(5): a(17.05 + .9 * (i / 5) ** 1.6, 'tic', .5, ton=1.3, pan=.4 - .2 * i)
	a(18.36, 'clic', 1.0); a(18.44, 'pop', .6); a(18.66, 'passage', .8); a(19.02, 'boing', .35, duree=.5); a(19.3, 'whoosh', .5, ton=1.3); a(19.45, 'whoosh', .5, ton=1.2); a(19.78, 'bulle-s11', .6); a(19.92, 'bulle-s11', .6, ton=1.15); a(20.0, 'bois-choc-2', 1.6, ton=1.1); a(20.0, 'tampon', .8); a(20.14, 'passage', .7)
	a(20.96, 'interrupteur-1', 1.3); a(20.99, 'ping', .6)
	for i, t in enumerate((21.14, 21.34, 21.54)): a(t, 'pop', .7, ton=.85 + .1 * i, pan=-.2)
	a(22.44, 'whoosh', .6, ton=.8); a(22.52, 'pop', .8, ton=1.2); a(23.12, 'papier-froisse-1', .35, duree=.4); a(23.12, 'whoosh', .7, ton=.9); a(23.84, 'clavier-2', .75, duree=1.55, ferm=.1)
	for i, t in enumerate((25.96, 26.46, 26.96)): a(t - .06, 'stylo', .4, duree=.25); a(t + .1, 'tampon', 1.0, ton=1 + .06 * i, pan=.3)
	a(27.7, 'whoosh', .7, ton=.8); a(28.1, 'pop', .6, ton=.7); a(30.12, 'whoosh', .7); a(30.46, 'porte-metal-couloir', .0)
	for i in range(6): a(30.62 + i * .25, 'cartes', .0); a(30.72 + i * .25, 'tac', .7, ton=.8 + .07 * i, pan=.3)
	for i, t in enumerate((33.5, 33.75, 34.0)): a(t, 'pop', .6, ton=.9 + .15 * i, pan=.2)
	for t in (35.0, 35.4, 35.75): a(t, 'tac', .6, ton=1.15, pan=.2)
	a(36.2, 'whoosh', .8, ton=.9); a(36.52, 'bois-choc-2', 1.0, ton=.9)
	for i in range(16): a(36.88 + .038 * i, 'tac', .45, ton=.9 + .03 * (i * 5 % 7), pan=-.4 + .05 * i)
	for i in range(20): a(37.6 + 2.4 * (i / 20) ** .62, 'tic', .40, ton=1.1 + .02 * i)
	a(40.0, 'tampon', .9); a(40.18, 'whoosh', .9, ton=.9); a(40.62, 'whoosh', .6, ton=.8); a(40.98, 'petard', .55, duree=.7, ferm=.3); a(41.0, 'magie', .5, duree=1.4, ferm=.6)
	for t in (44.44, 45.94, 47.44): a(t, 'passage', .7)
	a(46.05, 'bonne-reponse', .0); a(47.55, 'photo-1', .8); a(48.0, 'photo-2', .6); a(48.92, 'interrupteur-1', 1.0, ton=.7); a(49.1, 'porte-grince', .6, duree=1.4, ferm=.4)
	a(50.9, 'whoosh', .9, ton=.8); a(51.6, 'passage-lourd', .6); a(52.36, 'tampon', 1.0); a(53.68, 'passage', .7)
	for i in range(18): a(54.35 + .72 * i / 18, 'pop', .30, ton=.8 + .05 * (i * 7 % 9), pan=-.5 + .055 * i)
	a(56.1, 'whoosh', .8, ton=.8); a(56.5, 'pop', .8, ton=.6); a(56.7, 'fermeture-eclair', .0); a(56.8, 'whoosh', .4, ton=.7); a(58.12, 'pop', .8, ton=1.0, pan=-.4); a(58.52, 'pop', .8, ton=1.2, pan=-.1)
	a(59.16, 'passage', .7); a(59.98, 'impact-sourd', 1.1); a(60.02, 'pieces', .5, duree=.9, ferm=.4); a(60.34, 'pop', .5)
	for i in range(17): a(63.55 + i * .05, 'tic', .5 if i % 3 else .66, ton=.8 + .05 * (i * 7 % 5), pan=-.3 + .035 * i)
	a(64.5, 'tremblement', .5, duree=.95, ouv=.5, ferm=.05); a(65.42, 'verre-brise', .35, duree=1.2, ferm=.5); a(65.42, 'impact-fort', 1.0, duree=1.6, ferm=.8); a(65.5, 'passage-lourd', .6); a(66.86, 'whoosh', .8, ton=1.1)
	a(67.98, 'whoosh', .6); a(68.3, 'pop', .5); a(70.42, 'pop', .9, ton=.8); a(70.9, 'clic', .7); a(71.5, 'ping', .4)
	return [q for q in L if q[2] > 0]
def tout(sortie):
	v = voix(); tmp = pathlib.Path(tempfile.mkdtemp()); par = np.abs(v).max(0); w = int(.02 * S); e = np.repeat(par[:n // w * w].reshape(-1, w).max(1), w); e = np.pad(e, (0, n - len(e))) > .03; g = np.ones(n, np.float32); x = 1.0
	for i in range(0, n, 240): c = 0.0 if e[i:i + int(.10 * S)].any() else 1.0; x += (c - x) * (.09 if c < x else .022); g[i:i + 240] = x
	b = np.zeros((2, n), np.float32)
	for t, nom, vol, o in sons():
		ton = o.get('ton', 1); y = lire(bruit(nom), f'asetrate=44100*{ton},aresample={S}' if ton != 1 else None, 0, o.get('duree')); w = int(.03 * S); q = np.pad(y, ((0, 0), (0, w - y.shape[1] % w))); y /= np.sqrt((q.reshape(2, -1, w) ** 2).mean((0, 2)).max()) + 1e-6; y *= min(.22 * vol, .8 * min(1, vol * 1.6) / np.abs(y).max()); pose(b, y, t, 1.0, o.get('pan', 0), o.get('ouv', .002), o.get('ferm', .05))
	m = musique(); f = tmp / 'm.wav'; subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(R), '-ac', '2', '-i', '-', '-c:a', 'pcm_s24le', str(f)], input=m.T.astype('<f4').tobytes(), check=True); m = lire(f)[:, :n]; m = np.pad(m, ((0, 0), (0, n - m.shape[1]))); m *= .125 / (np.sqrt((m ** 2).mean()) + 1e-6); s = np.arange(n) / S; fin = np.clip((DUREE - s) / .9, 0, 1) ** 1.3
	db = lambda x, k: round(20 * float(np.log10(np.sqrt((x[:, k] ** 2).mean()) + 1e-6)), 1); mm = m * (.40 + .60 * g) * fin; bb = b * (.62 + .38 * g); print('sous la voix : voix', db(v, e), 'musique', db(mm, e), 'bruits', db(bb, e), '| sans la voix : musique', db(mm, ~e), 'bruits', db(bb, ~e))
	X = v + bb + mm; brut = tmp / 'b.wav'; subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(S), '-ac', '2', '-i', '-', '-c:a', 'pcm_s24le', str(brut)], input=(X * .6).T.astype('<f4').tobytes(), check=True)
	mes = lambda f: json.loads((lambda j: j[j.rindex('{'):])(subprocess.run(['ffmpeg', '-hide_banner', '-i', str(f), '-af', 'loudnorm=I=-14:TP=-1.2:LRA=11:print_format=json', '-f', 'null', '-'], capture_output=True, text=True).stderr)); gain = -14 - float(mes(brut)['input_i'])
	for _ in range(3):
		subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', str(brut), '-af', f'volume={gain:.2f}dB,alimiter=limit=0.84:attack=3:release=60:level=false', '-ar', '48000', '-c:a', 'pcm_s24le', str(sortie)], check=True); j = mes(sortie); d = -14 - float(j['input_i'])
		if abs(d) < .15: break
		gain += d
	print(sortie, 'force', j['input_i'], 'LUFS, crête', j['input_tp'], 'dB'); z = lire(sortie); print('par seconde', [round(float(20 * np.log10(np.sqrt((z[:, i * S:(i + 1) * S] ** 2).mean()) + 1e-6))) for i in range(int(DUREE))])
if __name__ == '__main__': (env if sys.argv[1] == 'voix' else tout)(sys.argv[2])
