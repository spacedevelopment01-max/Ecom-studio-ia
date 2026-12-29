"""Film 1 : des tambours et du marimba, comme dans un documentaire ; tout s'arrête quand l'animal bondit."""
from savane_plans import T
G, D = T.G, T.D; B_ = .5   # 120 temps par minute
FONDS = [(0, T.duree, 'grillon', 0, {})] if False else [(0, T.duree, 'vent-1', .55, {'filtre': 'highpass=f=120,lowpass=f=2600'}), (0, G['clac'], 'jungle-1', .50, {'filtre': 'highpass=f=700'}), (G['ouvre'], T.duree, 'oiseaux-2', .45)]
SONS = [(.05, 'pas-feuilles', .30, {'duree': 1.6, 'ferm': .4}), (2.05, 'branche', .30, {'duree': .8}), (G['faim'] + .02, 'chien-grogne', .42, {'duree': 1.7, 'ferm': .5, 'ton': .82}), (T(1, 'idée') - .02, 'clochette', .34, {'duree': 1.4}),
        (G['proie'] + .05, 'mouche', .26, {'duree': 2.2, 'ferm': .3, 'pan': .35}), (G['approche'], 'mouche', .22, {'duree': 1.6, 'ferm': .1, 'pan': .3}), (G['clac'] - .30, 'whoosh', .42), (G['clac'] + .06, 'claque-1', 1.0), (G['clac'] + .07, 'impact-sourd', .75, {'duree': .9}), (G['clac'] + .42, 'mouche', .16, {'duree': .75, 'filtre': 'lowpass=f=900'}),
        (G['ouvre'] + .12, 'magie', .45, {'duree': 1.8, 'ferm': .5}), (G['ouvre'] + .52, 'pop', .55), (G['royal'] + .02, 'passage', .30), (T(5, 'Clap'), 'lion', .40, {'duree': 2.2, 'ferm': .9}), (T(6, 'mord') + .02, 'claque-1', .55, {'ton': 1.25}), (T(6, 'mord') + .22, 'claque-1', .35, {'ton': 1.4})]
VOLUME = [(0, .9), (G['clac'] - .02, 1.05), (G['clac'], .0), (G['ouvre'] - .05, .0), (G['ouvre'], .95), (G['royal'], 1.05), (T.duree, 1.1)]
def musique(M, P, b, T):
    import numpy as np
    for n, i, pan, v, r in (('mar', 'marimba', -.15, .9, .3), ('kal', 'kalimba', .3, .7, .35), ('cor', 'cordes', 0, .55, .4), ('timb', 'timbales', 0, .9, .3), ('cb', 'contrebasse', 0, .8, .2), ('flu', 'flute_de_pan', .2, .5, .5)): P.piste(n, i, pan, v, r)
    c = G['clac']; k0 = c - int(c / B_) * B_; n = int(round((c - k0) / B_)); am = [57, 60, 62, 64, 67]
    for k in range(n):   # la traque : le même motif, de plus en plus serré
        t = k0 + k * B_; f = .28 + .30 * k / n
        for d, m in ((0, 45), (.75 * B_, 45)) if k % 4 == 0 else ((.5 * B_, 40),) if k % 4 == 2 else (): M['poser'](b['bat'], M['grosse'](), t + d, f * .8)
        if k > 3: M['poser'](b['bat'], M['cymb'](.02, 6000), t + B_ / 2, .05, .4); M['poser'](b['bat'], M['cymb'](.015, 6000), t + B_ * .75, .03, .4)
        for j, m in enumerate([(57, 64), (60, 64), (57, 62), (60, 67)][k % 4]): P.n('mar', t + j * B_ / 2, .4, m, f)
        if k % 8 == 5: P.n('kal', t, 1.2, 76, .4); P.n('kal', t + B_ / 2, 1.2, 74, .35)
    P.n('cor', c - 2.2, 2.15, 57, .30); P.n('cor', c - 2.2, 2.15, 58, .26); M['poser'](b['eff'], M['montee'](1.6), c - 1.6, .10)
    o = G['ouvre']; A = [(0, [57, 60, 64], 45), (4, [53, 57, 60], 41), (8, [55, 60, 64], 48), (12, [55, 59, 62], 43)]; m_ = int((T.duree - .9 - o) / B_)
    for k in range(m_):   # la fête : le même marimba, en majeur
        t = o + k * B_; ch = A[(k // 4) % 4]; no = ch[1]
        if k % 4 == 0: P.n('cb', t, 1.7, ch[2], .5); [P.n('cor', t, B_ * 3.9, m, .32) for m in no]
        M['poser'](b['bat'], M['grosse'](), t, .42 if k % 2 == 0 else .0); M['poser'](b['bat'], M['frappe'](), t, .16 if k % 2 else 0)
        for j in range(2): M['poser'](b['bat'], M['cymb'](.02), t + j * B_ / 2 + B_ / 4, .035, .3)
        for j in range(4): P.n('mar', t + j * B_ / 4, .3, no[(k + j) % 3] + 12 * (j == 2), .30 + .1 * (j == 0))
        if k % 4 == 2: P.n('kal', t, 1.0, no[2] + 12, .42); P.n('kal', t + B_ / 2, 1.0, no[1] + 12, .36)
    e = o + m_ * B_; [P.n('mar', e, 1.4, m, .6) for m in (48, 60, 64, 67)]; [P.n('cor', e, 1.0, m, .4) for m in (48, 60, 64)]; P.n('timb', e, .8, 48, .6); M['poser'](b['bat'], M['boum'](1.2), e, .35)
