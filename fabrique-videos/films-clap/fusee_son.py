"""Film 5 : le suspense d'un compte à rebours, puis tout l'orchestre au décollage."""
from fusee_plans import T, D, PRETS, APPUIS, DEPART
G = T.G; B_ = .5; F = G['feu'] + DEPART
FONDS = [(0, G['console'], 'vent', .30, {'filtre': 'lowpass=f=1500'}), (G['console'], G['c5'], 'laboratoire-1', .28), (G['c5'], F, 'tension', .55), (G['espace'], T.duree, 'vent-fort-1', .14, {'filtre': 'lowpass=f=500'})]
SONS = [(.05, 'radio', .20, {'duree': 1.5, 'ferm': .6}), (.02, 'impact-sourd', .50, {'duree': 1.4, 'ferm': .8}), *[(G['console'] + x - .02, 'interrupteur', 1.6, {'duree': .3}) for x in PRETS], *[(G['console'] + x - .01, 'impact-sourd', .30, {'duree': .22, 'ton': 1.3}) for x in PRETS], *[(G['console'] + x + .05, 'bonne-reponse', .16, {'duree': .5, 'ferm': .2, 'ton': 1 + .06 * i}) for i, x in enumerate(PRETS)], (T(2, 'Clap') - .03, 'magie', .34, {'duree': 1.3, 'ferm': .5}),
        *[(G['choix'] + x + .02, 'pop', .60) for x in APPUIS], *[(G['choix'] + x + .02, 'interrupteur-2', .50, {'duree': .3}) for x in APPUIS], *[(G[f'c{i}'] + .04, 'bip', .30, {'duree': .22, 'ton': 1.0}) for i in (5, 4, 3, 2)], (G['c1'] + .04, 'bip', .34, {'duree': .5, 'ton': 1.5}), *[(G[f'c{i}'] + .04, 'impact-sourd', .42, {'duree': .45}) for i in (5, 4, 3, 2, 1)],
        (F - .04, 'decollage', .90, {'duree': D['feu'] + D['vol'] + .4, 'ouv': .05, 'ferm': .8}), (F, 'explosion-loin', .70, {'duree': 2.2, 'ferm': 1.0}), (G['espace'] - .02, 'passage-lourd', .30), (G['espace'] + .1, 'magie', .22, {'duree': 1.6, 'ferm': .8}), (G['base'] + .02, 'radio', .16, {'duree': .5}), (T(7, 'commandant', fin=True) + .1, 'applaudir-peu', .24, {'duree': 1.2, 'ferm': .6})]
VOLUME = [(0, .95), (G['c5'] - .1, .95), (G['c5'], .8), (G['c1'], 1.0), (F - .1, .9), (F, .75), (G['vol'], .95), (G['espace'], 1.0), (G['base'], .85), (T.duree, .95)]
def musique(M, P, b, T):
    for n, i, pan, v, r in (('co', 'cordes', 0, .75, .4), ('cor', 'cuivres', .1, .75, .35), ('cb', 'contrebasse', 0, .9, .2), ('timb', 'timbales', 0, .9, .3), ('piz', 'pizzicato', -.25, .6, .3), ('glo', 'glockenspiel', .3, .4, .4), ('vc', 'violoncelle', -.1, .7, .3)): P.piste(n, i, pan, v, r)
    n = int(F / B_); k0 = F - n * B_; A = [(50, 57, 62), (50, 58, 62), (48, 55, 60), (45, 52, 57)]
    for k in range(n):   # la tension monte, demi-ton après demi-ton
        t = k0 + k * B_; u = k / n; no = A[(k // 4) % 4]; [P.n('vc', t + j * B_ / 2, B_ * .4, no[0] - 12 + (0, 12)[j], .30 + .25 * u) for j in (0, 1)]; M['poser'](b['bat'], M['grosse'](), t, (.20 + .22 * u) if k % 2 == 0 else 0); M['poser'](b['bat'], M['cymb'](.015, 8500), t + B_ / 2, .04, .3)
        if k % 4 == 0: [P.n('co', t, B_ * 3.9, m, .16 + .2 * u) for m in no]
        if k % 4 == 2: P.n('piz', t, .3, no[2] + 12, .36); P.n('piz', t + B_ / 2, .3, no[1] + 12, .30)
        if k > n - 8: P.n('timb', t, .4, 38, .3 + .05 * (k - n + 8)); P.n('timb', t + B_ / 2, .3, 38, .22)
    M['poser'](b['eff'], M['montee'](1.6), F - 1.6, .14); C = [((62, 66, 69, 74), 38), ((59, 62, 66, 71), 35), ((55, 59, 62, 67), 43), ((57, 61, 64, 69), 45)]; m_ = int((T.duree - .9 - F) / B_); mel = [74, 0, 78, 81, 0, 81, 79, 78, 76, 0, 74, 76, 78, 0, 76, 73]
    M['poser'](b['bat'], M['boum'](1.6), F, .5)
    for k in range(m_):   # l'envol
        t = F + k * B_; no, ba = C[(k // 4) % 4]
        if k % 4 == 0: [P.n('co', t, B_ * 3.9, m, .40) for m in no]; [P.n('cor', t, B_ * 3.6, m, .34) for m in no[:3]]; P.n('timb', t, .8, ba, .5)
        P.n('cb', t, B_ * .8, ba, .55); M['poser'](b['bat'], M['grosse'](), t, .42 if k % 2 == 0 else 0); M['poser'](b['bat'], M['frappe'](), t, .20 if k % 2 else 0); [M['poser'](b['bat'], M['cymb'](.02), t + j * B_ / 2, .05, .3) for j in (0, 1)]
        if mel[k % 16]: P.n('cor', t, B_ * .9, mel[k % 16], .46); P.n('glo', t, .6, mel[k % 16] + 12, .24)
    e = F + m_ * B_; [P.n('cor', e, 1.0, m, .5) for m in (50, 57, 62, 66, 69)]; [P.n('co', e, 1.0, m, .45) for m in (50, 62, 66, 69, 74)]; P.n('timb', e, .9, 38, .6)
