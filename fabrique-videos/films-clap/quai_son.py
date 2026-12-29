"""Film 3 : un piano triste et un violoncelle sous la pluie ; tout s'éclaire à l'arrivée du nouveau."""
from quai_plans import T, D
G = T.G; B_ = 60 / 88
FONDS = [(0, T.duree, 'pluie', .85, {'filtre': 'highpass=f=200,lowpass=f=7000'}), (0, G['nouveau'], 'foule-1', .16, {'filtre': 'lowpass=f=1600'}), (G['adieu'], T.duree, 'train-roues-1', .30, {'filtre': 'lowpass=f=900', 'ouv': .8})]
SONS = [(.05, 'cloche-gare', .30, {'duree': 1.6, 'ferm': .6}), (T(0, 'fini') + .25, 'tonnerre', .34, {'duree': 2.2, 'ferm': 1.2}), (G['pages'], 'vent', .40, {'duree': 2.6, 'ouv': .3, 'ferm': .9}), (T(1, 'soirées'), 'papier-froisse', .30, {'duree': .5}), (T(1, 'dimanches'), 'papier-froisse-2', .30, {'duree': .5}),
        (G['ticket'] + .10, 'machine-ecrire-1', .50, {'duree': D['ticket'] - .2, 'ferm': .1, 'ton': 1.25}), (T(3, "j'ai"), 'impact-sourd', .42, {'duree': 1.0, 'ferm': .5}), (G['adieu'] + .02, 'train-passe', .46, {'duree': D['adieu'] + 1.0, 'ouv': .3, 'ferm': .9}), (G['adieu'] + .9, 'goutte', .40),
        (G['nouveau'] + .02, 'passage', .26), (T(5, 'Clap'), 'magie', .40, {'duree': 1.6, 'ferm': .6}), *[(T(5, m) - .02, 'pop', .24) for m in ('trouve', 'écrit', 'fait', 'monte')], (T(6, 'seule'), 'pieces', .24, {'duree': .7, 'ferm': .3}), (G['rancune'] + .05, 'train-vapeur', .28, {'duree': 1.8, 'ferm': .8}), (T(7, 'rancune') + .55, 'pop', .28)]
VOLUME = [(0, .95), (T(3, "j'ai") - .5, .9), (T(3, "j'ai") - .1, .15), (G['adieu'], .85), (G['nouveau'] - .2, .5), (T(5, 'Clap') - .02, .5), (T(5, 'Clap'), 1.1), (G['rancune'], .95), (T.duree, .95)]
def musique(M, P, b, T):
    for n, i, pan, v, r in (('pia', 'piano', -.1, .95, .45), ('vc', 'violoncelle', .15, .75, .45), ('co', 'cordes', 0, .55, .5), ('cb', 'contrebasse', 0, .7, .2), ('glo', 'glockenspiel', .3, .4, .4)): P.piste(n, i, pan, v, r)
    A = [((57, 64, 69, 72), 45), ((53, 60, 65, 69), 41), ((48, 55, 64, 67), 48), ((52, 59, 64, 68), 40)]; o = T(5, 'Clap') - .02; n = int(o / B_) + 1; k0 = o - n * B_
    for k in range(n):   # la rupture, en mineur
        t = k0 + k * B_; no, ba = A[(k // 4) % 4]
        if t < 0: continue
        if k % 4 == 0: P.n('cb', t, B_ * 3.8, ba, .34); [P.n('co', t, B_ * 3.9, m, .22) for m in no[:3]]
        for j in range(2): P.n('pia', t + j * B_ / 2, 1.1, no[(k * 2 + j) % 4] + (12 if (k + j) % 4 == 3 else 0), .40 - .06 * j)
        if k % 4 == 2: P.n('vc', t, B_ * 1.9, (69, 65, 64, 62)[(k // 4) % 4], .42)
    C = [((60, 64, 67, 72), 48), ((55, 59, 62, 67), 43), ((57, 60, 64, 69), 45), ((53, 57, 60, 65), 41)]; b2 = B_ / 1.25; m_ = int((T.duree - 1.0 - o) / b2)
    for k in range(m_):   # le nouveau : la même mélodie, en majeur, et qui avance
        t = o + k * b2; no, ba = C[(k // 4) % 4]
        if k % 4 == 0: [P.n('co', t, b2 * 3.9, m, .30) for m in no[:3]]
        P.n('cb', t, b2 * .8, ba + (7 if k % 2 else 0), .42); M['poser'](b['bat'], M['grosse'](), t, .30 if k % 2 == 0 else 0); M['poser'](b['bat'], M['frappe'](), t, .12 if k % 2 else 0); M['poser'](b['bat'], M['cymb'](.02), t + b2 / 2, .035, .3); [P.n('pia', t + j * b2 / 2, .7, no[(k * 2 + j) % 4] + 12 * (j == 1), .42) for j in (0, 1)]
        if k % 4 == 3: P.n('glo', t, 1.0, no[2] + 24, .34); P.n('glo', t + b2 / 2, 1.0, no[3] + 24, .30)
    e = o + m_ * b2; [P.n('pia', e, 1.6, m, .5) for m in (36, 48, 60, 64, 67, 72)]; [P.n('co', e, 1.2, m, .34) for m in (48, 60, 64, 67)]
