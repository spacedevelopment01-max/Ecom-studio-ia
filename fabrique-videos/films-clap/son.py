"""Le son d'un film : la voix gratuite de Clap, une musique composée ici, les bruitages de Clap, puis la vidéo finie.
  python son.py <film> <dossier des images> <sortie.mp4>      (VOIX = dossier des voix)"""
import importlib, os, pathlib, subprocess, sys, tempfile
import numpy as np
ICI = pathlib.Path(__file__).resolve().parent; sys.path[:0] = [str(ICI), str(ICI.parent / 'kit/outils')]
src = (ICI.parent / 'pub-clap/musique.py').read_text(encoding='utf-8'); src = src[:src.index("P = Partition(); bq")].replace('DUREE = 33.2', 'DUREE = 40.0').replace('__file__', repr(str(ICI.parent / 'pub-clap/musique.py'))); M = {}; exec(compile(src, 'musique', 'exec'), M)
R = M['R']; S = 48000; K = ICI.parent / 'kit/moteur/public'
def lire(f, filtre=None, de=0, d=None, sr=S):
    o = subprocess.run(['ffmpeg', '-v', 'error', *(['-ss', str(de)] if de else []), *(['-t', str(d)] if d else []), '-i', str(f), *(['-af', filtre] if filtre else []), '-ac', '2', '-ar', str(sr), '-f', 'f32le', '-'], capture_output=True, check=True).stdout; return np.frombuffer(o, np.float32).reshape(-1, 2).T.copy()
def bruit(nom):
    f = K / 'bruitages' / nom
    if f.is_file(): return f
    L = sorted((K / 'bruitages').rglob(nom + '.*')) + sorted((K / 'sons').glob(nom + '.*')) + sorted((K / 'bruitages').rglob(nom + '-1.*')); L = [q for q in L if q.is_file()]; assert L, nom; return L[0]
def fabriquer(film, images, sortie):
    P = importlib.import_module(film + '_plans'); So = importlib.import_module(film + '_son'); T = P.T; n = int(T.duree * S); tmp = pathlib.Path(tempfile.mkdtemp()); bus = lambda: np.zeros((2, n), np.float32); T.audio(tmp / 'voix.wav')
    v = lire(tmp / 'voix.wav', getattr(So, 'SOIN', 'highpass=f=75,equalizer=f=3400:t=q:w=1.2:g=1.8,acompressor=threshold=-22dB:ratio=2.6:attack=8:release=140:makeup=1.5'))[:, :n]; v = np.pad(v, ((0, 0), (0, n - v.shape[1]))); v *= .19 / np.sqrt((v[np.abs(v) > .012] ** 2).mean())
    def poser(b, y, t, vol=1.0, pan=0.0, ouv=.004, ferm=.04):
        y = y.copy(); a, z = max(1, int(ouv * S)), max(1, min(y.shape[1] // 2, int(ferm * S))); y[:, :a] *= np.linspace(0, 1, a); y[:, -z:] *= np.linspace(1, 0, z); y[0] *= min(1, 1 - pan); y[1] *= min(1, 1 + pan); i = int(t * S)
        if i < 0: y = y[:, -i:]; i = 0
        m = min(y.shape[1], n - i)
        if m > 0: b[:, i:i + m] += y[:, :m] * vol
    par = np.abs(v).max(0); w = int(.02 * S); e = np.repeat(par[:n // w * w].reshape(-1, w).max(1), w); e = np.pad(e, (0, n - len(e))) > .03; g = np.ones(n, np.float32); x = 1.0   # tout s'efface en douceur sous la voix
    for i in range(0, n, 240): c = 0.0 if e[i:i + int(.12 * S)].any() else 1.0; x += (c - x) * (.09 if c < x else .02); g[i:i + 240] = x
    B, A = bus(), bus()
    for q in So.SONS:   # (instant, bruitage, volume, {options}) : le son est ramené à la même force, puis au volume demandé
        t, nom, vol, *o = q; o = o[0] if o else {}; ton = o.get('ton', 1); f = f'asetrate=44100*{ton},aresample={S}' if ton != 1 else None; f = ','.join(x for x in (f, o.get('filtre')) if x) or None; y = lire(bruit(nom), f, o.get('de', 0), o.get('duree')); w = int(.03 * S); q = np.pad(y, ((0, 0), (0, w - y.shape[1] % w))); y /= np.sqrt((q.reshape(2, -1, w) ** 2).mean((0, 2)).max()) + 1e-6; y *= min(.27 * vol, .8 * min(1, vol * 1.6) / np.abs(y).max()); poser(B, y, t, 1.0, o.get('pan', 0), o.get('ouv', .003), o.get('ferm', .06 if o.get('duree', 9) < 3 else .4))
    for a, z, nom, vol, *o in So.FONDS:   # un lieu qu'on entend du début à la fin d'un moment
        o = o[0] if o else {}; y = lire(bruit(nom), o.get('filtre')); y /= np.sqrt((y ** 2).mean()) + 1e-6; m = int((z - a) * S); y = np.tile(y, (1, m // y.shape[1] + 1))[:, :m]; poser(A, y, a, vol * .05, 0, o.get('ouv', .3), o.get('ferm', .3))
    N = int(40.0 * R); M['N'] = N; Pa, bq = M['Partition'](), M['Banque'](); b = {k: M['bus']() for k in ('sec', 'doux', 'bat', 'eff')}; So.musique(M, Pa, b, T); y = M['jouer'](Pa, bq, 40.0) if Pa.notes or Pa.frappes else np.zeros((2, N), np.float32); y = y[:, :N]; y = np.pad(y, ((0, 0), (0, N - y.shape[1]))); y = y / (np.abs(y).max() + 1e-6) * .8 * getattr(So, 'ORCH', 1.0) + b['sec'] * .8 + b['doux'] + b['bat'] + b['eff']; y = y + .22 * M['reverb'](b['sec'] + b['doux'] * .6, 1.8)[:, :N]
    f = tmp / 'm.wav'; subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(R), '-ac', '2', '-i', '-', '-c:a', 'pcm_s24le', str(f)], input=y.T.astype('<f4').tobytes(), check=True); m = lire(f)[:, :n]; m = np.pad(m, ((0, 0), (0, n - m.shape[1]))); m *= .11 / (np.sqrt((m ** 2).mean()) + 1e-6); vol = np.interp(np.arange(n) / S, *zip(*So.VOLUME)); fin = np.clip((T.duree - np.arange(n) / S) / .7, 0, 1)
    db = lambda x, k: round(20 * float(np.log10(np.sqrt((x[:, k] ** 2).mean()) + 1e-6)), 1); print('sous la voix : voix', db(v, e), 'musique', db(m * vol * (.36 + .64 * g), e), 'lieu', db(A * (.5 + .5 * g), e), 'bruits', db(B * (.62 + .38 * g), e), '| sans la voix : musique', db(m * vol, ~e), 'lieu', db(A, ~e), 'bruits', db(B, ~e))
    if len(sys.argv) > 4:
        w = S // 10; q = lambda x: 20 * np.log10(np.sqrt((x[0][:n // w * w].reshape(-1, w) ** 2).mean(1)) + 1e-6); b_, v_ = q(B * (.62 + .38 * g)), q(v); print('bruits, au plus fort de chacun :', [(s[1], round(float(b_[int(s[0] * 10):int(s[0] * 10) + 8].max()))) for s in So.SONS if s[0] < T.duree - .5]); return
    X = v * 1.0 + B * (.62 + .38 * g) + (A * (.5 + .5 * g) + m * vol * (.36 + .64 * g)) * fin; brut = tmp / 'b.wav'
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(S), '-ac', '2', '-i', '-', '-c:a', 'pcm_s24le', str(brut)], input=(X * .6).T.astype('<f4').tobytes(), check=True)
    import json; j = subprocess.run(['ffmpeg', '-hide_banner', '-i', str(brut), '-af', 'loudnorm=I=-14:TP=-1.2:LRA=11:print_format=json', '-f', 'null', '-'], capture_output=True, text=True).stderr; j = json.loads(j[j.rindex('{'):]); gain = -14 - float(j['input_i'])
    if str(images).endswith('.mp4'): subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', str(images), '-i', str(brut), '-filter_complex', f'[1:a]volume={gain:.2f}dB,alimiter=limit=0.84:attack=3:release=60:level=false[a]', '-map', '0:v', '-map', '[a]', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '256k', '-ar', '48000', '-shortest', '-movflags', '+faststart', str(sortie)], check=True); print(sortie, 'son refait'); return   # l'image déjà faite, seulement le son
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-framerate', '30', '-i', str(pathlib.Path(images) / '%04d.jpg'), '-i', str(brut), '-filter_complex', f'[1:a]volume={gain:.2f}dB,alimiter=limit=0.84:attack=3:release=60:level=false[a]', '-map', '0:v', '-map', '[a]', '-c:v', 'libx264', '-crf', '18', '-maxrate', '14M', '-bufsize', '24M', '-preset', 'medium', '-pix_fmt', 'yuv420p', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-colorspace', 'bt709', '-c:a', 'aac', '-b:a', '256k', '-ar', '48000', '-shortest', '-movflags', '+faststart', str(sortie)], check=True); print(sortie, round(T.duree, 2), 's')
if __name__ == '__main__': fabriquer(*sys.argv[1:4])
