"""Film 6 : la fête, puis le grand froid des années d'avant, puis l'orchestre du Nouvel An."""
from annee_plans import T, D, OUVRE, CASSE, MOT, GELE
G = T.G; B_ = .46; X = G['brise'] + CASSE; C_ = G['clap'] + .10
FONDS = [(0, G['b26'], 'foule-1', .20, {'filtre': 'lowpass=f=1600'}), (G['b26'], C_, 'vent-fort-1', .52), (C_, G['brise'], 'vent', .16, {'filtre': 'lowpass=f=900'}), (G['feux'], T.duree, 'foule-1', .30, {'filtre': 'lowpass=f=2600'})]
SONS = [(.0, 'feu-artifice-1', .55, {'duree': 1.6, 'ferm': .7}), (.75, 'feu-artifice-2', .34, {'duree': 1.5, 'ferm': .7}), (G['b26'] + .02, 'impact-sourd', .55, {'duree': .8, 'ferm': .4}), (G['b26'] + .02, 'pas-neige', .30, {'duree': .7, 'ferm': .3}), (G['b25'] + .02, 'impact-sourd', .62, {'duree': .8, 'ferm': .4, 'ton': .85}), (G['glace'] + .02, 'cloche-eglise', .24, {'duree': 1.6, 'ferm': .9, 'ton': .8}), (G['glace'] + GELE, 'glace-craque', .70, {'duree': 1.2, 'ferm': .5}),
        (C_ - .06, 'pas-neige', .55, {'duree': .5}), (C_, 'ressort', .34, {'duree': .7, 'ferm': .3}), (G['clap'] + MOT - .03, 'magie', .40, {'duree': 1.3, 'ferm': .6}), *[(G['cadeaux'] + x - .02, 'bouchon', .75, {'duree': .4}) for x in OUVRE], *[(G['cadeaux'] + x + .03, 'pop', .45, {'ton': 1 + .08 * i}) for i, x in enumerate(OUVRE)], *[(G['cadeaux'] + x + .08, 'clochette', .28, {'duree': .9, 'ferm': .5, 'ton': 1 + .06 * i}) for i, x in enumerate(OUVRE)],
        (G['brise'] + .02, 'glace-craque', .60, {'duree': .45, 'ton': 1.15}), (X - .02, 'verre-brise', .95, {'duree': 1.6, 'ferm': .7}), (X, 'impact-sourd', .75, {'duree': .9, 'ferm': .4}), (X + .10, 'magie', .30, {'duree': 1.4, 'ferm': .7}), *[(G['feux'] + x, f'feu-artifice-{1 + i % 3}', .42 - .03 * (i % 2), {'duree': 1.6, 'ferm': .8, 'ton': .92 + .06 * (i % 4), 'pan': (-.4, .4, 0)[i % 3]}) for i, x in enumerate((.05, .40, .95, 1.75, 2.65, 3.4))], (T(6, 'vrai', fin=True) - .05, 'applaudissements', .32, {'duree': 1.9, 'ouv': .15, 'ferm': 1.0})]
VOLUME = [(0, 1.0), (G['b26'] - .05, 1.0), (G['b26'], .55), (C_ - .1, .55), (C_, 1.0), (G['brise'], .9), (X - .05, .35), (X, 1.1), (T.duree, 1.05)]
def musique(M, P, b, T):
    for n, i, pan, v, r in (('glo', 'glockenspiel', .3, .55, .45), ('cel', 'celesta', -.3, .5, .5), ('piz', 'pizzicato', -.15, .7, .3), ('co', 'cordes', 0, .7, .4), ('cor', 'cuivres', .1, .7, .35), ('cb', 'contrebasse', 0, .9, .2), ('timb', 'timbales', 0, .85, .3), ('vc', 'violoncelle', -.1, .7, .35)): P.piste(n, i, pan, v, r)
    A = [((60, 64, 67, 72), 48), ((65, 69, 72, 77), 41), ((62, 67, 71, 74), 43), ((60, 64, 67, 72), 48)]; mel = [76, 79, 84, 83, 81, 77, 81, 84, 83, 79, 74, 79, 84, 0, 79, 76]
    def fete(a, z, plein):
        n = int((z - a) / B_ + .01)
        for k in range(n):
            t = a + k * B_; no, ba = A[(k // 4) % 4]; P.n('cb', t, B_ * .6, ba + (0 if k % 2 == 0 else 7), .5); M['poser'](b['bat'], M['grosse'](), t, .30 if k % 2 == 0 else 0); M['poser'](b['bat'], M['frappe'](), t, .13 if k % 2 else 0); [M['poser'](b['bat'], M['cymb'](.03, 9500), t + j * B_ / 2, .07 if j else .05, .4) for j in (0, 1)]; [P.n('piz', t + B_ / 2, .2, m, .30) for m in no[:3]]   # les grelots
            if mel[k % 16]: P.n('glo', t, .7, mel[k % 16] + 12, .34); P.n('cel', t, .7, mel[k % 16], .34); P.n('co', t, B_ * .9, mel[k % 16], .30 + .14 * plein)
            if plein and k % 4 == 0: [P.n('cor', t, B_ * 3.4, m, .36) for m in no[:3]]; P.n('timb', t, .8, ba, .45)
        return a + n * B_
    fete(0, G['b26'] - .15, 0); f = G['b26']
    for i, (t, no) in enumerate(((f, (45, 52, 60)), (G['b25'], (44, 51, 59)), (G['glace'], (41, 48, 56)))): d = (G['b25'], G['glace'], C_)[i] - t; [P.n('vc', t, d * .95, m, .42) for m in no]; P.n('cel', t + .1, 1.2, no[2] + 24, .30); P.n('cel', t + .1 + B_, 1.2, no[1] + 24, .22); P.n('timb', t, .9, no[0] - 12 + 5, .35)   # le grand froid
    M['poser'](b['eff'], M['montee'](C_ - G['glace'] - 1.0), G['glace'] + 1.0, .08); fete(C_, G['brise'] - .1, .5); M['poser'](b['eff'], M['montee'](CASSE), G['brise'], .16); M['poser'](b['bat'], M['boum'](1.6), X, .5); e = fete(X, T.duree - 1.0, 1.0)
    [P.n('cor', e, .9, m, .5) for m in (60, 64, 67, 72)]; [P.n('co', e, .9, m, .45) for m in (72, 76, 79, 84)]; P.n('timb', e, .9, 48, .6); P.n('glo', e, 1.2, 96, .4); P.n('cb', e, .9, 36, .6)
