"""Film 4 : une usine qui tourne en rythme ; ses machines font la musique."""
from usine_plans import T, D, TACS, GARDE, HOP, PERS
G = T.G; B_ = .5
FONDS = [(G['hall'], G['vide'], 'machine-1', .34, {'filtre': 'lowpass=f=1800'}), (0, G['hall'], 'electricite-1', .22, {'filtre': 'lowpass=f=1200'}), (G['vide'] + .1, G['fin'], 'nuit-1', .45), (G['fin'], T.duree, 'machine-1', .20, {'filtre': 'lowpass=f=700'})]
SONS = [(.05, 'clavier', .24, {'duree': .9, 'ferm': .3}), (G['hall'] - .42, 'passage-lourd', .42, {'duree': 1.0}), (G['hall'] + .04, 'forge', .40, {'duree': 1.0, 'ferm': .5}), (G['idees'] + .03, 'chaine', .24, {'duree': 1.0, 'ferm': .4}), (G['idees'] + GARDE - .42, 'passage', .22), (G['idees'] + GARDE + .16, 'clochette', .42, {'duree': 1.3, 'ferm': .5}),
        *[(G['texte'] + x - .02, 'marteau', .70, {'duree': .5, 'ton': .8 + .07 * i}) for i, x in enumerate(TACS)], *[(G['texte'] + x - .02, 'impact-sourd', .45, {'duree': .4}) for x in TACS], (G['voix'] + .04, 'micro-ondes', .16, {'duree': .4}), (G['voix'] + .45, 'harpe', .24, {'duree': 1.2, 'ferm': .5}),
        *[(G['monte'] + .25 + .38 * i, 'photo', .26, {'duree': .3}) for i in range(max(1, int((D['monte'] - .4) / .38)))], (G['sortie'] + HOP - .02, 'ressort', .55, {'duree': 1.1, 'ferm': .5}), (G['sortie'] + HOP + .28, 'magie', .36, {'duree': 1.5, 'ferm': .6}),
        *[(G['vide'] + .3 + .16 * i, 'bip', .20, {'duree': .08, 'ton': 1.0 + .06 * (i % 3)}) for i in range(max(1, int((PERS - .5) / .16)))], (G['vide'] + PERS - .02, 'interrupteur', 1.2, {'duree': .3}), (G['vide'] + PERS + .02, 'erreur', .22, {'duree': .5}), (G['vide'] + PERS + .55, 'hibou', .20, {'duree': 1.0, 'ferm': .4}), (T(7, 'Clap'), 'ping', .34), (T(7, 'quand') - .05, 'train-vapeur', .18, {'duree': 1.2, 'ferm': .6})]
VOLUME = [(0, .7), (G['hall'] - .05, .6), (G['hall'], 1.1), (G['vide'] - .02, 1.05), (G['vide'] + .05, .22), (G['fin'] - .05, .22), (G['fin'], 1.05), (T.duree, 1.0)]
def musique(M, P, b, T):
    for n, i, pan, v, r in (('xyl', 'xylophone', -.25, .7, .25), ('mar', 'marimba', .2, .8, .25), ('piz', 'pizzicato', .1, .7, .3), ('cb', 'contrebasse', 0, .95, .15), ('cor', 'cuivres', 0, .5, .3), ('co', 'cordes', 0, .45, .4), ('tub', 'trombone', -.1, .6, .2)): P.piste(n, i, pan, v, r)
    A = [((60, 64, 67), 48), ((57, 60, 64), 45), ((53, 57, 60), 41), ((55, 59, 62), 43)]; h = G['hall']; fin = T.duree - 1.0; n = int((fin - h) / B_); mel = [76, 79, 81, 79, 76, 72, 74, 71]
    [P.n('mar', h - (4 - k) * B_ / 2, .3, m, .30) for k, m in enumerate((60, 62, 64, 67)) if h - (4 - k) * B_ / 2 > 0]
    for k in range(n):   # une petite marche mécanique
        t = h + k * B_; no, ba = A[(k // 4) % 4]; P.n('cb', t, B_ * .6, ba + (0 if k % 2 == 0 else 7), .55); P.n('tub', t, B_ * .4, ba - 0, .36 if k % 2 == 0 else .2); M['poser'](b['bat'], M['grosse'](), t, .34 if k % 2 == 0 else 0); M['poser'](b['bat'], M['frappe'](), t, .15 if k % 2 else 0); [M['poser'](b['bat'], M['cymb'](.012, 7500), t + j * B_ / 4, .045 if j % 2 else .025, .35 - .5 * (j % 2)) for j in range(4)]
        [P.n('piz', t + B_ / 2, .2, m, .36) for m in no]; [P.n('mar', t + j * B_ / 4, .2, no[(k + j) % 3] + 12, .24) for j in range(4)]
        if (k // 8) % 2 == 0: P.n('xyl', t, .25, mel[k % 8], .40); P.n('xyl', t + B_ * .75, .2, mel[(k + 1) % 8], .28)
        if k % 4 == 0 and k >= 8: [P.n('cor', t, B_ * 1.4, m, .30) for m in no]
    e = h + n * B_; [P.n('mar', e, .8, m, .6) for m in (48, 60, 64, 67, 72)]; [P.n('cor', e, .7, m, .42) for m in (60, 64, 67)]; P.n('cb', e, .8, 36, .6)
