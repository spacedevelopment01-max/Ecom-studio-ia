"""Les textes à l'image et le film fini : mots calés sur la voix, chiffres qui comptent, règles, noms, barre de progression ; puis image + son en MP4.
  python habille.py <film> <dossier png 1080x1920> <son.wav> <film.mp4>      python habille.py <film> <dossier png> <son.wav> - 12,80,200 <planche.jpg> : quelques images seulement"""
import sys, os, json, math, pathlib, subprocess; ICI = pathlib.Path(__file__).resolve().parent; sys.path.insert(0, str(ICI))
import numpy as np; from PIL import Image, ImageDraw, ImageFont, ImageFilter; from courbes import doux
PO = ICI.parent / 'kit/moteur/public'; L_, H_, IPS = 1080, 1920, 24; TY = {}
def police(nom, t):
    if (nom, t) not in TY:
        f = next(PO.rglob(nom + '.ttf')); q = ImageFont.truetype(str(f), t)
        if 'variable' in nom: q.set_variation_by_axes([700])
        TY[nom, t] = q
    return TY[nom, t]
MEM = {}
def mot(s, nom='Oswald-variable', t=96, c='#ffffff', esp=0, ombre=.85, trait=0):
    """un mot : (image en couleurs prémultipliées, largeur, hauteur), avec une ombre portée douce qui le détache de l'image"""
    k = (s, nom, t, c, esp, ombre, trait)
    if k in MEM: return MEM[k]
    f = police(nom, t); w = int(sum(f.getlength(x) + esp for x in s) - esp if esp else f.getlength(s)) + 1; a, d = f.getmetrics(); m = int(t * .55); im = Image.new('L', (w + 2 * m, a + d + 2 * m), 0); g = ImageDraw.Draw(im); x = m
    if esp:
        for q in s: g.text((x, m), q, 255, font=f); x += f.getlength(q) + esp
    else: g.text((m, m), s, 255, font=f)
    A = np.asarray(im, np.float32) / 255; o = np.asarray(im.filter(ImageFilter.GaussianBlur(t * .05)), np.float32) / 255; o2 = np.asarray(im.filter(ImageFilter.GaussianBlur(t * .22)), np.float32) / 255; O = np.clip(np.roll(o, int(t * .03), 0) * .75 + o2 * .9, 0, 1) * ombre; rgb = np.array([int(c[i:i + 2], 16) for i in (1, 3, 5)], np.float32) / 255; al = A + O * (1 - A); MEM[k] = (np.dstack([A[..., None] * rgb, al]), w, a + d, m); return MEM[k]
def colle(im, T, x, y, op=1., z=1.):
    """pose le mot ; x, y : milieu ; z : taille"""
    if op <= .003: return
    P = T[0]
    if abs(z - 1) > .004: h, l = P.shape[:2]; n = (max(2, int(l * z)), max(2, int(h * z))); P = np.dstack([np.asarray(Image.fromarray(P[..., k], 'F').resize(n, Image.BILINEAR)) for k in range(4)])
    h, l = P.shape[:2]; x0, y0 = int(round(x - l / 2)), int(round(y - h / 2)); a, b, c, d = max(0, x0), max(0, y0), min(im.shape[1], x0 + l), min(im.shape[0], y0 + h)
    if c > a and d > b: q = P[b - y0:d - y0, a - x0:c - x0] * op; im[b:d, a:c] = im[b:d, a:c] * (1 - q[..., 3:]) + q[..., :3]
def carre(im, x0, y0, x1, y1, c=(1, 1, 1), op=1.): x0, y0, x1, y1 = (int(round(v)) for v in (max(0, x0), max(0, y0), min(L_, x1), min(H_, y1))); im[y0:y1, x0:x1] = im[y0:y1, x0:x1] * (1 - op) + np.array(c, np.float32) * op
def ressort(u): return 0. if u <= 0 else 1 - math.exp(-9 * u) * math.cos(13 * u)
def ligne(im, t, mots, t0, t1, fin, y, nom='Oswald-variable', taille=104, c='#ffffff', cle='#ffd24a', larg=880, maj=True, inter=1.12):
    """une phrase, mot à mot, au rythme de la voix ; les mots entre *étoiles* portent la couleur"""
    if not t0 - .05 <= t < fin: return
    W = mots.split(' '); l = sum(mot(w.strip('*').upper() if maj else w.strip('*'), nom, taille)[1] for w in W) + taille * .26 * (len(W) - 1); taille = int(taille * larg / l) if larg < l < larg * 1.3 else taille; e = np.array([len(w.strip('*')) + 1.6 for w in W], float); D = t0 + np.concatenate([[0], np.cumsum(e)[:-1]]) / e.sum() * (t1 - t0) * .92; T = [mot((w.strip('*').upper() if maj else w.strip('*')), nom, taille, cle if w.startswith('*') else c) for w in W]; esp = taille * .26; R, r, l = [], [], 0
    for k, q in enumerate(T):
        if r and l + q[1] > larg: R.append(r); r, l = [], 0
        r.append(k); l += q[1] + esp
    R.append(r); f = 1 - doux((t - fin + .12) / .12)
    for i, r in enumerate(R):
        l = sum(T[k][1] for k in r) + esp * (len(r) - 1); x = L_ / 2 - l / 2
        for k in r: u = t - D[k] + .04; s = ressort(u); colle(im, T[k], x + T[k][1] / 2, y + (i - (len(R) - 1) / 2) * taille * inter + (1 - min(1, s)) * 26, min(1, max(0, u) / .09) * f, .8 + .2 * s); x += T[k][1] + esp
def dit(im, t, V, S_, y=1375, **k):
    """toutes les phrases : V = voix posée [(début, fin, vitesse, texte)], S_ = ce qu'on écrit pour chacune (None : rien)"""
    for i, (v, s) in enumerate(zip(V, S_)):
        if s: s, o = s if isinstance(s, tuple) else (s, {}); fin = min(v[1] + .55, V[i + 1][0] - .02 if i + 1 < len(V) else 99); ligne(im, t, s, v[0], v[1], o.get('fin', fin), o.get('y', y), **{**k, **{a: b for a, b in o.items() if a not in ('fin', 'y')}})
# ------------------------------------------------ les six films
def t_machine(im, t, V):
    O = '#ff7a1a'
    if t < 2.02:
        n = int(round(400 * doux(t / .75))); z = 1 + .05 * math.exp(-((t - .78) / .05) ** 2) + .012 * math.sin(t * 60) * (t > .8); colle(im, mot(str(n), t=400, c='#ffffff'), L_ / 2, 345, min(1, t / .05 + .5), z); colle(im, mot('EXPLOSIONS PAR SECONDE', t=82, c=O), L_ / 2, 600, doux((t - .25) / .15)); colle(im, mot('moteur V8 à 6 000 tours par minute', 'Instrument-700', 40), L_ / 2, 680, doux((t - .5) / .2) * .92)
    dit(im, t, V, [None, ('*LÀ-DEDANS*', dict(y=1400, taille=130)), 'Voilà ce qu’il *cache*', '*8 pistons*', 'et au-dessus de chacun', ('le *feu*', dict(taille=150)), 'Des centaines de *pièces*', 'Une seule qui *casse*', 'et tout *s’arrête*', ('Et pourtant', dict(y=1330)), ('il *repart*', dict(taille=150, fin=14.9, y=1400))], cle=O)
def t_tempete(im, t, V):
    B = '#7fe3ff'; u = (t - 3.7) / 1.5
    if 3.7 < t < 6.15:
        # la règle est plantée dans la vague : elle grandit avec elle, à sa vraie distance
        import tempete_labo as W; o, v, fo, ro = W.vue(t); c = W.Cam(o, v, fo, L_, H_, ro); hz = np.linspace(0, 30, 7); q = doux(u); f = 1 - doux((t - 6.0) / .12)
        xs = np.linspace(-120, 60, 181); px = c.voit(np.stack([xs, 0 * xs + W.crete(t) - 6, 0 * xs + 15], -1))[0]; xw = float(np.interp(118, px, xs)); yy = c.voit(np.stack([0 * hz + xw, 0 * hz + W.crete(t) - 6, hz], -1))[1]; y0 = float(yy[0]); y1 = y0 + (float(yy[-1]) - y0) * q; carre(im, 114, y1, 122, y0, op=.95 * f)
        for k in range(7):
            y = float(yy[k])
            if y >= y1 - 2: carre(im, 114, y - 3, 174 if k % 2 == 0 else 148, y + 3, op=.95 * f); k % 2 == 0 and colle(im, mot(f'{5 * k} m', t=50), 240, y, f)
        colle(im, mot(f'{int(round(30 * q))} M', t=210, c=B), 640, 262, f * min(1, (t - 3.7) / .1))
    dit(im, t, V, ['Tu es *seul*', 'tout en haut de ce *phare*', ('Et *elle* arrive', dict(taille=120)), None, 'Le phare *tient*', 'jusqu’à la *prochaine*', ('Et toi,', dict(y=1235, fin=14.9, taille=130)), ('tu tiendrais jusqu’au *matin* ?', dict(y=1440, fin=14.9))], cle=B)
def t_duel(im, t, V):
    R = '#ff3b2f'; A = '#cfd8e6'
    dit(im, t, V, [('Un *chevalier*', dict(cle=A)), 'Un *samouraï*', 'Ce soir,', 'un seul repart *debout*', 'Aucun des deux ne *recule*', ('*20 kilos* d’acier', dict(cle=A)), 'Un sabre comme un *rasoir*', ('Et toi,', dict(y=300, fin=14.9, taille=120)), ('tu mises sur *qui* ?', dict(y=440, fin=14.9, taille=120))], cle=R, y=1400)
    for x, n, s, c, d in ((285, '1', 'LE CHEVALIER', A, 13.05), (795, '2', 'LE SAMOURAÏ', R, 13.3)): q = ressort((t - d) / 1.); colle(im, mot(n, t=170, c=c), x, 1300, min(1, max(0, t - d) / .08), .7 + .3 * q); colle(im, mot(s, t=66), x, 1430, min(1, max(0, t - d - .08) / .1))
def t_geants(im, t, V):
    J = '#ffd24a'; E_ = [(2.25, 5.0, 'T-REX', '12 m', 12), (5.15, 8.45, 'BALEINE BLEUE', '30 m', 30), (8.65, 12.1, 'TITANIC', '269 m', 269)]
    for a, z, n, m, L in E_:
        if a <= t < z: f = min(1, (t - a) / .08) * (1 - doux((t - z + .12) / .12)); s = ressort(t - a); colle(im, mot(n, t=150 if len(n) < 9 else 118), L_ / 2, 265, f, .75 + .25 * s); d = a + 1.15; q = doux((t - d) / .55); v = (f'{L * q:.0f} m'); colle(im, mot(v, t=210, c=J), L_ / 2, 450, f * min(1, max(0, t - d) / .06))
    dit(im, t, V, [('Tu te crois *grand* ?', dict(taille=130)), None, None, None, None, None, None, None, ('Et *toi* ?', dict(y=300, taille=150, fin=14.9)), None, None], cle=J)
    if t > 12.9:
        import geants_labo as G; o, v, fo, ro = G.vue(t)[:4]; c = G.Cam(o, v, fo, L_, H_, ro); P = np.array([[0, 0, 2.1]]); r = c.voit(P); x, y = float(r[0][0]), float(r[1][0]); q = doux((t - 12.9) / .35); h = 190 * q; carre(im, x - 3, y - 20 - h, x + 3, y - 20, (1, .82, .29), 1); colle(im, mot('TOI', t=110, c=J), min(max(x, 170), 910), y - 90 - h, q); colle(im, mot('1,75 m', t=58), min(max(x, 170), 910), y - 90 - h - 86, q)
def t_pompei(im, t, V):
    O = '#ffcf7a'; N = 'Caladea-700'
    if 2.55 < t < 4.95: f = min(1, (t - 2.55) / .18) * (1 - doux((t - 4.75) / .2)); colle(im, mot('POMPÉI', N, 176, esp=int(14 + 10 * (t - 2.55) / 2.4)), L_ / 2, 330, f); colle(im, mot('la veille', 'Caladea-700-italique', 104, O), L_ / 2, 490, f * doux((t - 3.25) / .2))
    dit(im, t, V, [('Demain,', dict(y=1280, fin=2.4)), ('cette ville n’existe *plus*', dict(y=1410, fin=2.4)), None, None, 'Plus de *10\u00a0000* personnes vivent ici', 'Personne ne regarde la *montagne*', ('Demain,', dict(y=1290, fin=14.9)), ('elle *explose*', dict(y=1420, fin=14.9, taille=150, cle='#ff6a2a'))], cle=O, nom=N, taille=100, maj=False, y=1400)
def t_metamorphose(im, t, V):
    import metamorphose_labo as ML; M, T0, PAS = ML.M['MOTS'], 3.0, .75; V_ = '#8affc1'
    if t < 2.35: f = 1 - doux((t - 1.9) / .2); colle(im, mot('AVANT', t=92), 270, 330, f); colle(im, mot('APRÈS', t=92, c=V_), 810, 330, f * min(1, max(0, t - .5) / .1))
    dit(im, t, V, [('Un bloc *gris*', dict(y=1420)), ('et à la fin,', dict(y=1420)), ('*ça*', dict(y=1420, taille=170, fin=1.93)), ('Un mot,', dict(y=1300, fin=2.9)), ('un *changement*', dict(y=1430, fin=2.9))] + [None] * 10 + [('Même *endroit*', dict(y=300)), ('même *château*', dict(y=300)), ('*10 mots*', dict(y=300, taille=150)), ('et tu es au *cinéma*', dict(y=320, fin=14.95))], cle=V_)
    k = int((t - T0) / PAS) if t >= T0 else -1
    if 0 <= k < 10: u = t - T0 - k * PAS; s = ressort(u); f = min(1, u / .05 + .3) * (1 - doux((u - PAS + .08) / .08)); colle(im, mot(M[k].upper(), t=230), L_ / 2, 320, f, .7 + .3 * s); colle(im, mot(f'{k + 1} / 10', 'Instrument-700', 60, V_), L_ / 2, 490, f)
    if 2.9 < t < 10.6:
        f = doux((t - 2.9) / .15) * (1 - doux((t - 10.4) / .2)); q = np.clip((t - T0) / PAS, 0, 10)
        for i in range(10): x = 105 + i * 88; carre(im, x, 1500, x + 78, 1512, op=.32 * f); carre(im, x, 1500, x + 78 * min(1, max(0, q - i) * 4), 1512, (.54, 1, .76), f)
    if t > 12.45:   # les dix mots reviennent, tous ensemble
        for r, L in enumerate((M[:4], M[4:7], M[7:])):
            W = [mot(m.upper(), t=76, c=V_ if M.index(m) % 2 else '#ffffff') for m in L]; e = 44; x = L_ / 2 - (sum(w[1] for w in W) + e * (len(W) - 1)) / 2
            for m, w in zip(L, W): colle(im, w, x + w[1] / 2, 1330 + 108 * r, min(1, max(0, t - 12.5 - .05 * M.index(m)) / .08)); x += w[1] + e
def voix(f): return json.loads(pathlib.Path(f).with_suffix('.json').read_text())
def image(n, i, dos, V):
    f = pathlib.Path(dos) / f'{i:04d}.png'; im = np.asarray(Image.open(f).convert('RGB'), np.float32) / 255
    if im.shape[0] != H_: im = np.asarray(Image.fromarray((im * 255).astype(np.uint8)).resize((L_, H_), Image.LANCZOS), np.float32) / 255
    im = im.copy(); globals()['t_' + n](im, i / IPS, V); return (np.clip(im, 0, 1) * 255 + .5).astype(np.uint8)
if __name__ == '__main__':
    n, dos, so, out = sys.argv[1:5]; V = voix(so)
    if out == '-':
        L = [Image.fromarray(image(n, int(i), dos, V)).resize((324, 576), Image.LANCZOS) for i in sys.argv[5].split(',')]; P = Image.new('RGB', (324 * len(L), 576)); [P.paste(x, (324 * k, 0)) for k, x in enumerate(L)]; P.save(sys.argv[6], quality=92); sys.exit()
    p = subprocess.Popen(['ffmpeg', '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{L_}x{H_}', '-r', str(IPS), '-i', '-', '-i', so, '-map', '0:v', '-map', '1:a', '-c:v', 'libx264', '-preset', 'medium', '-crf', '18', '-maxrate', '22M', '-bufsize', '30M', '-pix_fmt', 'yuv420p', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-c:a', 'aac', '-b:a', '224k', '-movflags', '+faststart', '-t', '15', out], stdin=subprocess.PIPE)
    from multiprocessing import Pool; from functools import partial
    with Pool(3) as q:
        for x in q.imap(partial(image, n, dos=dos, V=V), range(360), chunksize=6): p.stdin.write(x.tobytes())
    p.stdin.close(); sys.exit(p.wait())
