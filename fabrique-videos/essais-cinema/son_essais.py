"""Le son des six essais : la voix gratuite de Clap, une musique libre de droits calée d'elle-même sur les moments forts de l'image, et de vrais bruits (moteur, orage, acier, rugissement, corne de brume, foule…). Jamais de bruit de vent.
  python son_essais.py <film> <sortie.wav>      python son_essais.py cherche <film> <musiques…> : où la musique tombe le mieux      VOIX, JOURNAUX, MUSIQUES : dossiers"""
import json, os, pathlib, sys; ICI = pathlib.Path(__file__).resolve().parent; sys.path[:0] = [str(ICI.parent / 'pub-motion' / x) for x in ('v5', 'v2', 'v4', 'v6')]
import numpy as np, son
from son import S, lire, pose
from bruit import *
from son_montre import tic, metal, verre, lame, cran
son.FIN = 15.0; son.N = int(15 * S); BR = ICI.parent / 'kit/moteur/public/bruitages'; G = {}; un = lambda y: np.atleast_2d(y)[0]; MUS = pathlib.Path(os.environ.get('MUSIQUES', '.'))
def vrai(nom, de=0., d=None, pique=True, vite=1., filtre=None):
    """un vrai bruit de la banque, ramené à un niveau commun ; pique : il commence pile sur son attaque"""
    k = (nom, vite, filtre)
    if k not in G: f = next(iter(sorted(BR.rglob(nom + '.*')))); q = ','.join([x for x in (f'asetrate={int(48000 * vite)},aresample=48000' if vite != 1 else '', filtre or '') if x]) or None; y = lire(f, ('aresample=48000,' + q) if q else None); G[k] = y / np.abs(y).max()
    y = G[k]
    if pique: p = np.abs(y).max(0); a = max(0, int(np.argmax(p > .25)) - 120); y = y[:, a:]
    return y[:, int(de * S):int((de + d) * S) if d else None].copy()
def boucle(y, d):
    """un fond qui dure : le même bruit, raccordé en fondu"""
    n, m = y.shape[1], int(d * S); f = min(int(.25 * S), n // 3); o = np.zeros((2, m + n), np.float32); i = 0
    while i < m: q = y.copy(); q[:, :f] *= np.linspace(0, 1, f) if i else 1; q[:, -f:] *= np.linspace(1, 0, f); o[:, i:i + n] += q; i += n - f
    return o[:, :m]
def moteur(d, tours, v=1., s=0):
    """un V8 calculé : huit explosions par deux tours, chacune un peu différente ; tours : fonction du temps -> tours par minute"""
    n = int(d * S); t = np.arange(n) / S; r = np.array([tours(x) for x in np.linspace(0, d, 400)]); r = np.interp(t, np.linspace(0, d, 400), r); ph = np.cumsum(r / 60 * 4) / S; k = ph.astype(int); u = ph - k; g = np.random.default_rng(s); F = 1 + .30 * np.sin(k % 8 * 2.4) + .05 * g.normal(0, 1, k.max() + 2)[k]; y = F * (np.exp(-u * 7) * np.sin(TAU_ * u * 1.0) + .5 * np.exp(-u * 11) * np.sin(TAU_ * u * 3.1) + .30 * np.exp(-u * 16) * np.sin(TAU_ * u * 7.3)); b = passe(g.normal(0, 1, n), 300, 3800) * np.exp(-u * 9) * .9; y = np.tanh(1.9 * (y + b * (.25 + r / 9000))); return duo(passe(y, 38, 5200) * v * (.55 + .45 * np.minimum(1, r / 5000)))
TAU_ = 2 * np.pi
def banc():
    b = np.zeros((2, son.N), np.float32); return b, lambda y, t, v=1., pan=0., o=.0006, f=.03: pose(b, np.array(y if np.ndim(y) == 2 else (y, y), np.float32), t, v * .5, o, f, pan)
p_ = lambda k: .6 * float(np.sin(2.1 * k)); dd = dict
def fond(t, K): return np.interp(t, [k[0] for k in K], [k[1] for k in K]).astype(np.float32)
AX = np.arange(son.N) / S
# ------------------------------------------------ les six films : la voix (phrase, instant, durée la plus longue), la musique (fichier, début), les moments forts
def b_machine():
    b, j = banc(); j(moteur(2.0, lambda t: 1400 + 5200 * min(1, t / 1.3) ** 1.6, 1.5), 0, 1.25, 0, .004, .02); j(grosse(1., 3), 2.0, 1.9); j(vrai('impact-fort-1'), 2.0, .9); j(vrai('chute-objet-1') if list(BR.rglob('chute-objet-1.*')) else metal(300, .8, 3, 8), 2.05, .5)
    [j(metal(420 + 130 * (k * 5 % 7), .55, k, 9), 2.12 + .11 * k + .004 * k * k, .55, p_(k)) for k in range(14)]; [j(cran(k, 1100 + 120 * (k % 5)), 5.5 + .125 * k, .42 + .2 * (k % 4 == 0), p_(k)) for k in range(26)]; [(j(coup(.24, 170, 46, .7, k), q, .55 + .5 * f), j(grosse(.35, 30 + k) * np.linspace(1, 0, grosse(.35, 30 + k).shape[-1]) ** 1.5, q, .25 + .75 * f, p_(k))) for k, (q, f) in enumerate(((4.53, .6), (5.0, .2), (5.67, .5), (5.9, .2), (6.1, .3), (6.29, .5), (6.46, 1), (6.62, .7), (6.78, .3), (6.94, .5), (7.09, .5), (7.24, .3), (7.39, .3), (7.55, .2), (7.7, .2), (7.86, .3), (8.03, .3), (8.2, .3), (8.38, .5), (8.59, 1.25), (8.83, 1)))]
    [j(metal(700 + 90 * k, .4, 40 + k, 12), 9.0 + .17 * k, .3, p_(k)) for k in range(9)]; j(metal(150, 1.4, 5, 3), 10.9, 1.0); j(coup(.5, 90, 30, .6, 7), 10.9, 1.2)
    [j(cran(60 + k, 900 + 60 * k), 11.25 + .13 * k, .5, p_(k)) for k in range(12)]; [j(coup(.12, 200, 80, .9, 20 + k), 12.5 + .09 * k, .5) for k in range(5)]; j(grosse(1., 9), 13.0, 1.8); j(moteur(2.0, lambda t: 1600 + 4800 * min(1, t / .5) - 900 * np.clip((t - .7) / .3, 0, 1) + 1900 * np.clip((t - 1.1) / .4, 0, 1), 1.6, 4), 13.0, 1.5, 0, .004, .12); return b
def b_tempete():
    b, j = banc(); v = boucle(vrai('vagues-2', pique=False, filtre='lowpass=f=1100'), 15); j(v * fond(AX, [(0, .5), (3, .7), (5.9, 1.3), (6.3, .8), (9, .5), (15, .8)]), 0, .85); q = boucle(vrai('pluie-toit-1', pique=False, filtre='highpass=f=500,lowpass=f=6000'), 15); j(q * fond(AX, [(0, .6), (6.1, .6), (6.3, .15), (8, .5), (15, .6)]), 0, .30)
    for k, (t, v) in enumerate(((1.05, 1.1), (4.75, 1.2), (10.3, 1.2), (14.45, 1.5))): j(vrai(f'tonnerre-{1 + k}'), t + .03, v); j(coup(.3, 300, 40, 1.4, k), t, 1.1)
    j(grosse(1.2, 5), 6.2, 2.0); j(vrai('impact-fort-1'), 6.2, 1.1); j(vrai('vagues-3', filtre='lowpass=f=1800'), 6.2, 1.3, 0, .002, .6); j(vrai('verse-eau-1') if list(BR.rglob('verse-eau-1.*')) else vrai('verser-eau-1', 0, 2.), 7.0, .5); [j(metal(98, 2.2, k, 2.2), 2.6 + 3.9 * k, .5) for k in range(3)]; [j(coup(.5, 70, 32, .2, 30 + k), 4.2 + .33 * k, .5 + .12 * k) for k in range(6)]; return b
def b_duel():
    b, j = banc(); q = boucle(vrai('pluie-1', pique=False, filtre='highpass=f=400,lowpass=f=6500'), 15); j(q, 0, .28); q = boucle(vrai('feu-1', pique=False), 15); j(q, 0, .35)
    for k, (t, g) in enumerate(((.55, 1.), (3.05, 1.1), (4.95, 1.1), (7.40, 1.25))): j(vrai(f'epee-{1 + k % 2}', 0, 1.3, vite=(1., .88, .94, .8)[k]), t, 1.25 * g); j(metal((880, 740, 990, 620)[k], 1.5, k, 3.2), t, .75 * g); j(grosse(.9, k), t, 1.5 * g); j(lame(k), t - .01, .7); [j(tic(3400 + 300 * i, i), t + .09 + .06 * i, .25, p_(i)) for i in range(6)]
    for k, t in enumerate((2.3, 4.6, 6.6, 9.3, 10.6, 11.9)): j(coup(.26, 120, 40, .6, 30 + k), t, .9)
    j(metal(330, .9, 11, 6), 9.35, .5, -.3); j(vrai('epee-degaine-1', 0, 1.1), 10.65, .9, .3); [j(coup(.3, 88, 36, .7, 50 + k), 12.0 + .27 * k, .55 + .05 * k, p_(k)) for k in range(10)]; j(grosse(1.1, 21), 14.62, 1.7); j(vrai('tonnerre-2'), 14.62, .7); return b
def b_geants():
    b, j = banc(); q = boucle(vrai('vagues-1', pique=False, filtre='lowpass=f=900'), 15); j(q, 0, .5); [j(grosse(1.1, k), t, v) for k, (t, v) in enumerate(((1.25, .9), (1.72, 1.2), (2.2, 1.8), (5.1, 1.6), (8.6, 2.0), (12.6, 1.5)))]; j(vrai('dinosaure-1', 0, 2.4, vite=.8), 2.25, 1.4); j(vrai('tremblement-1', 0, 2.) if list(BR.rglob('tremblement-1.*')) else coup(.9, 60, 28, .3), 2.2, .5); j(vrai('baleine-1', 0, 3.2, pique=False, vite=.85), 5.15, 1.3, 0, .05, .5); j(vrai('plouf-1') if list(BR.rglob('plouf-1.*')) else vrai('vagues-3', 0, 1.5), 5.1, .7, .2)
    j(vrai('bateau-corne-1', 0, 3.0, vite=.72), 8.65, 1.5, 0, .004, .4); j(vrai('bateau-corne-2', 0, 2.0, vite=.72), 12.65, .9, 0, .01, .4); [j(metal(110, 1.6, k, 2.6), 8.6 + 1.3 * k, .45, p_(k)) for k in range(3)]; [j(vrai('goutte-1'), 13.6 + .42 * k, .35, p_(k)) for k in range(3)]; return b
def b_pompei():
    b, j = banc(); j(boucle(vrai('foule-1', pique=False), 15) * fond(AX, [(0, .8), (5, .9), (9, .55), (13.25, .5), (13.3, 0)]), 0, .55); j(boucle(vrai('oiseaux-1', pique=False), 15) * fond(AX, [(0, .5), (4.5, 1), (9, .6), (13.25, .5), (13.3, 0)]), 0, .35); [j(vrai('pas-gravier-1', 0, .5), .3 + .55 * k, .4, p_(k)) for k in range(8)]; [j(vrai(f'marteau-{1 + k % 3}', 0, .5), 1.1 + 1.45 * k, .22, .7 * (-1) ** k) for k in range(3)]; j(vrai('chevaux-galop-1', 0, 1.8), 1.9, .2, .6, .1, .6)
    [j(grosse(.9, k), t, v) for k, (t, v) in enumerate(((2.6, .9), (4.9, 1.1), (8.2, 1.1)))]; [j(coup(.9, 58, 26, .15, 60 + k), 11.2 + .5 * k, .5 + .2 * k) for k in range(4)]; j(grosse(1.5, 8), 13.3, 2.2); j(vrai('explosion-loin-1'), 13.3, 1.5, 0, .001, .3); j(vrai('volcan-1') if list(BR.rglob('volcan-1.*')) else vrai('tonnerre-4'), 13.32, 1.2, 0, .01, .3); return b
def b_metamorphose():
    b, j = banc(); j(coup(.3, 140, 46, .8, 1), .0, .9); j(metal(660, .6, 3, 8), .95, .45, .4); j(vrai('glissade-1', 0, .5) if False else cran(4, 1400), 1.95, .8); W = [3 + .75 * k for k in range(10)]; [j(coup(.3, 165, 46, .9, 10 + k), t, 1.15) for k, t in enumerate(W)]; [j(tic(1800 + 110 * k, k), t + .375, .5, p_(k)) for k, t in enumerate(W)]
    [j(vrai('pierre-choc-1', 0, .6), 3.12 + .07 * k, .6 - .06 * k, p_(k)) for k in range(7)]; [j(vrai('pierre-choc-2', 0, .5), 3.8 + .09 * k, .45, p_(k)) for k in range(5)]; j(vrai('tremblement-1', 0, 1.) if list(BR.rglob('tremblement-1.*')) else coup(.9, 60, 28, .3), 4.5, .9, 0, .01, .4); [j(vrai('pas-feuilles-1', .1 * k, .3), 5.27 + .07 * k, .35, p_(k)) for k in range(5)]; [j(pop(300 + 40 * k), 6.02 + .05 * k, .25, p_(k)) for k in range(10)]; j(vrai('verser-eau-1', 0, 1.1), 6.75, .8, 0, .01, .5); j(vrai('tonnerre-loin-1', 0, 1.2), 7.5, .6, 0, .01, .5); j(gong((523, 659, 784, 1047), .04, 1.2), 8.25, .8); j(boucle(vrai('vagues-1', pique=False, filtre='lowpass=f=1200'), 6.), 9.0, .3, 0, .3, .2); j(vrai('allumette-1', 0, .8), 9.72, .9); j(boucle(vrai('feu-1', pique=False), 5.2), 9.8, .55, 0, .1, .2)
    j(grosse(1.1, 7), 10.5, 2.0); j(vrai('cymbale-2', 0, 2.), 10.5, .5); j(vrai('corbeau-1', 0, 1.), 11.2, .2, .6); j(grosse(1.1, 9), 13.5, 1.3); return b
FILMS = dict(
    machine=(b_machine, 'e-machine', [('Quatre cents', .05, 1.60), ('Là-dedans', 1.70, .40), ('Voilà ce', 2.75, .85), ('Huit pistons', 5.45, .7), ('Et au-dessus', 7.72, .78), ('le feu', 8.58, .5), ('Des centaines', 9.25, .92), ('Une seule', 10.28, .72), ('et tout', 11.05, .75), ('Et pourtant', 12.15, .35), ('il repart', 12.85, .5)], ('hyper-ultra-racing-0.wav', 19.905), [(2.0, 3), (5.5, 2), (9.0, 1), (13.0, 3)]),
    tempete=(b_tempete, 'e-tempete', [('Tu es seul', .05, .5), ('tout en haut', .68, 1.2), ('Et elle arrive', 2.55, .65), ('Trente', 3.75, 1.1), ('Le phare', 8.5, .7), ('Jusqu', 9.5, .9), ('Et toi', 11.5, .5), ('tu tiendrais', 12.15, 1.0)], ('epic-endgame-cinematic-0.wav', 5.535), [(6.2, 4), (1.05, 1), (10.3, 1), (14.45, 2)]),
    duel=(b_duel, 'e-duel', [('Un chevalier', .03, .5), ('Un samou', .95, .65), ('Ce soir', 2.45, .45), ('un seul', 3.35, .8), ('Aucun', 5.6, 1.0), ('Vingt', 9.35, .85), ('Un sabre', 10.65, 1.05), ('Et toi', 12.1, .3), ('tu mises', 12.6, .6)], ('determined-pursuit-epic-orchestra-loop-0.wav', 27.855), [(.55, 2), (3.05, 2), (4.95, 2), (7.40, 3), (9.3, 1), (11.9, 2)]),
    geants=(b_geants, 'e-geants', [('Tu te crois', .05, .85), ('Lui', 2.3, .22), ("c'est le T", 2.62, .78), ('Douze', 3.55, .7), ('La baleine', 5.25, .85), ('Trente', 6.45, .75), ('Et le Titanic', 8.7, .8), ('Deux cent', 9.85, 1.5), ('Et toi', 12.35, .5), ('Tu es là', 13.0, .36), ('en bas', 13.42, .3)], ('generic-trailer-music-0.mp3', 97.99), [(2.2, 2), (5.1, 2), (8.6, 4), (12.6, 2)]),
    pompei=(b_pompei, 'e-pompei', [('Demain', .05, .45), ('cette ville', .6, 1.15), ('Pompéi', 2.6, .6), ('la veille', 3.3, .5), ('Plus de', 5.0, 1.8), ('Personne', 8.7, 1.5), ('Demain', 12.3, .5, dd(n=1)), ('elle explose', 13.0, .7)], ('adventure-intro-title-cinematic-epic-0.wav', 10.29), [(4.9, 1), (8.2, 2), (13.3, 4)]),
    metamorphose=(b_metamorphose, 'e-metamorphose', [('Un bloc', .05, .7), ('Et à la fin', .9, .42), ('ça', 1.38, .35), ('Un mot', 1.95, .3), ('un changement', 2.35, .45)] + [(m, 3.0 + .75 * k, .6) for k, m in enumerate(('Forme', 'Pierre', 'Terre', 'Herbe', 'Arbres', 'Eau', 'Ciel', 'Soleil', 'Brume', 'Feu'))] + [('Même endroit', 10.75, .6), ('même château', 11.5, .65), ('Dix mots', 12.5, .6), ('et tu es', 13.2, .9)], ('drum-and-bass-0.wav', 7.125), [(3.0 + .75 * k, 1) for k in range(10)] + [(10.5, 4)]))
def cherche(x, M, fps=200):
    """l'instant de la musique où ses coups tombent le mieux sur les moments forts : attaques des graves et montée d'énergie"""
    y = x.mean(0); h = S // fps; n = len(y) // h; W = np.hanning(1024); Y = np.pad(y, (512, 1024)); F = np.abs(np.fft.rfft(np.lib.stride_tricks.sliding_window_view(Y, 1024)[::h][:n] * W, axis=1)); e = np.maximum(np.diff(np.log1p(F[:, :120] * 2), axis=0, prepend=0), 0).sum(1); e = np.convolve(e, np.hanning(7) / 3.5, 'same'); e /= e.std(); r = np.sqrt(np.convolve(y[:n * h] ** 2, np.ones(h) / h)[h - 1::h][:n]); c = np.concatenate([[0], np.cumsum(r)]); m = lambda a, b: (c[np.clip(b, 0, n)] - c[np.clip(a, 0, n)]) / np.maximum(1, np.clip(b, 0, n) - np.clip(a, 0, n)); o = np.arange(0, max(1, n - int(13.5 * fps))); s = np.zeros(len(o)); t = sum(w for _, w in M)
    for q, w in M:
        i = o + int(q * fps); s += w / t * np.minimum(5, e[np.clip(i, 0, n - 1)])
        if w >= 3: s += .9 * w / t * np.clip(np.log(m(i, i + fps) / (m(i - fps, i) + .004) + 1e-6), -1.5, 2.2)
    s += .5 * np.log(m(o, o + 15 * fps) / r.mean() + .05); k = int(np.argmax(s)); return k / fps, float(s[k])
if __name__ == '__main__':
    if sys.argv[1] == 'cherche':
        for f in sys.argv[3:]: x = lire(MUS / f); print(sys.argv[2], f[:34], *(round(v, 3) for v in cherche(x, FILMS[sys.argv[2]][4])), round(x.shape[1] / S, 1), flush=True)
        sys.exit()
    n = sys.argv[1]; br, D_, PH, (mu, de), M = FILMS[n]; son.PH = [(D_, *p) for p in PH]
    def musique():
        x = lire(MUS / mu); o = de if de is not None else cherche(x, M)[0]; b = np.zeros((2, son.N), np.float32); pose(b, x[:, int(o * S):int((o + 15) * S)].copy(), 0, 1., .004, .25); print('musique', mu, 'à', round(o, 3)); return b / (np.sqrt((b ** 2).mean()) + 1e-6) * .17
    R_ = []; v0 = son.voix
    def voix(): b, R = v0(); R_.extend(R); return b, R
    son.voix, son.musique, son.bruits = voix, musique, br; sys.argv = [sys.argv[0], sys.argv[2]]; son.faire(); pathlib.Path(sys.argv[1]).with_suffix('.json').write_text(json.dumps(R_, ensure_ascii=False))
