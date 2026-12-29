"""Film 2 : une contrebasse à pas de loup, des claquements de doigts ; tout s'ouvre en grand quand la porte cède."""
from coffre_plans import T, D
G = T.G; B_ = .5
FONDS = [(0, G['ouverture'] + .8, 'tension-2', .42, {'filtre': 'lowpass=f=900'}), (G['ouverture'] + .9, T.duree, 'feu-1', .30, {'ouv': .8})]
_e = [T(2, m) for m in ('Trouver', 'Écrire', 'Faire', 'Et')]
SONS = [(.02, 'impact-sourd', .55, {'duree': 1.6, 'ferm': .8, 'ton': .8}), (.05, 'laser-1', .10, {'duree': .5}), (G['note'] + .03, 'papier-froisse', .40, {'duree': .7, 'ferm': .3}), *[(G['serrures'] + .28 + .16 * i, 'bip', .16, {'duree': .14}) for i in range(4)], *[(x - .08, 'passage', .22, {'duree': .4}) for x in _e],
        (G['horloge'], 'tic-tac-1', .45, {'duree': D['horloge'], 'ton': 1.9, 'ferm': .1}), (G['equipe'] + .05, 'electricite', .22, {'duree': .6, 'ferm': .3}), (T(4, 'Clap'), 'ping', .30),
        *[(G[f'c{i}'] + .05, 'cle-serrure', .50, {'duree': .30, 'ton': 1.1 + .06 * i, 'ferm': .06}) for i in range(4)], *[(G[f'c{i}'] + .17, 'interrupteur', .8, {'duree': .25}) for i in range(4)], (G['c3'] + .19, 'impact-fort', .45, {'duree': .8, 'ferm': .4}),
        (G['ouverture'] + .02, 'chaine', .30, {'duree': .95, 'ferm': .2}), (G['ouverture'] + .82, 'porte-metal-couloir', .60, {'duree': 1.8, 'ferm': .6, 'ton': .8}), (G['ouverture'] + 1.0, 'magie', .30, {'duree': 1.8, 'ferm': .6}), (G['salon'] + .05, 'pop', .35)]
VOLUME = [(0, .95), (G['horloge'], 1.0), (G['c0'] - .05, .85), (G['c3'] + .15, 1.0), (G['c3'] + .2, .15), (G['ouverture'] + .7, .3), (G['ouverture'] + .9, 1.05), (T.duree, 1.0)]
def musique(M, P, b, T):
    for n, i, pan, v, r in (('cb', 'contrebasse', 0, 1.0, .15), ('vib', 'vibraphone', .3, .6, .4), ('piz', 'pizzicato', -.25, .75, .25), ('cor', 'cuivres', .1, .55, .3), ('flu', 'flute', .2, .4, .4), ('pia', 'piano', -.1, .7, .25), ('co', 'cordes', 0, .5, .4)): P.piste(n, i, pan, v, r)
    fin = G['c3'] + .17; k0 = fin - int(fin / B_) * B_; n = int(round((fin - k0) / B_)); L = [38, 41, 43, 44, 45, 44, 43, 41]
    for k in range(n):   # à pas de loup
        t = k0 + k * B_; f = .50 + .15 * k / n; P.n('cb', t, B_ * .8, L[k % 8], f)
        if k % 2: M['poser'](b['bat'], M['frappe'](), t, .13, .2); M['poser'](b['bat'], M['cymb'](.02, 8000), t, .04, -.3)
        M['poser'](b['bat'], M['cymb'](.012, 9000), t + B_ * .66, .03, .3)
        if k % 8 in (3, 6) and k > 2: [P.n('vib', t + j * B_ / 3, .5, m, .36) for j, m in enumerate((74, 77, 80))]
        if k > 7: P.n('piz', t, .25, L[k % 8] + 24, .42); P.n('piz', t + B_ * .66, .25, L[(k + 1) % 8] + 24, .34)
    [P.n('cor', fin, .30, m, .55) for m in (50, 56, 62)]; o = G['ouverture'] + .9; [P.n('co', o - .7, .7, m, .34) for m in (57, 62, 66)]; A = [([50, 57, 62, 66], 38), ([47, 54, 59, 62], 35), ([43, 55, 59, 62], 43), ([45, 57, 61, 64], 45)]; m_ = int((T.duree - .9 - o) / B_)
    for k in range(m_):   # la soirée est retrouvée : la même marche, en majeur
        t = o + k * B_; no, ba = A[(k // 4) % 4]
        if k % 4 == 0: [P.n('co', t, B_ * 3.9, m, .34) for m in no]; [P.n('cor', t, B_ * .9, m, .30) for m in no[1:]]
        P.n('cb', t, B_ * .8, ba + (7 if k % 2 else 0), .55); M['poser'](b['bat'], M['grosse'](), t, .36 if k % 2 == 0 else 0); M['poser'](b['bat'], M['frappe'](), t, .15 if k % 2 else 0); M['poser'](b['bat'], M['cymb'](.02), t + B_ * .66, .04, .3); [P.n('pia', t + j, .3, m, .40) for j in (0, B_ * .66) for m in no[1:]]
        if k % 4 == 1: [P.n('vib', t + j * B_ / 3, .6, m, .40) for j, m in enumerate((74, 78, 81))]
    e = o + m_ * B_; [P.n('pia', e, 1.4, m, .55) for m in (38, 50, 57, 62, 66)]; [P.n('co', e, 1.0, m, .4) for m in (50, 57, 62, 66)]
