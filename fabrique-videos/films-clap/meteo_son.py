"""Film 8 : l'indicatif de la météo, la chaleur, le brouillard, la sieste, puis le soleil et la pluie de vidéos."""
from meteo_plans import T, D, VUS, TOMBE
G = T.G; B_ = .48; X = G['clap'] + .30; P_ = G['pluie'] + TOMBE
FONDS = [(0, G['lundi'], 'vent', .16, {'filtre': 'lowpass=f=1400'}), (G['lundi'], G['mercredi'], 'mouche-1', .20), (G['mercredi'], G['dimanche'], 'vent-fort-1', .24, {'filtre': 'lowpass=f=700'}), (G['dimanche'], G['clap'], 'vent', .14, {'filtre': 'lowpass=f=900'}), (G['clap'], P_, 'oiseaux-1', .34), (P_, T.duree, 'pluie-2', .55, {'ouv': .4})]
SONS = [*[(.04 + .10 * i, 'pop', .42, {'ton': .9 + .12 * i}) for i in range(3)], (G['lundi'] - .10, 'passage', .24), (T(1, 'grosse') - .02, 'serpent-1', .20, {'duree': 1.0, 'ferm': .5}), (T(1, 'panne') - .02, 'mauvaise-reponse-1', .22, {'duree': .7, 'ferm': .3}), (G['mercredi'] - .10, 'passage', .24), (T(2, 'brouillard') - .05, 'bateau-corne-1', .30, {'duree': 1.7, 'ferm': .7}), (G['dimanche'] - .10, 'passage', .24), (T(3, 'avis') - .02, 'erreur', .18, {'duree': .4}), (T(3, 'flemme') - .15, 'chat-ronronne-1', .34, {'duree': 1.2, 'ferm': .5}),
        (G['clap'] - .02, 'passage-lourd', .34, {'duree': .8, 'ferm': .4}), (X, 'magie', .40, {'duree': 1.5, 'ferm': .7}), *[(G['arc'] + x, 'pop', .46, {'ton': 1 + .09 * i}) for i, x in enumerate(VUS)], *[(G['arc'] + x + .06, 'clochette', .26, {'duree': .9, 'ferm': .5, 'ton': 1 + .07 * i}) for i, x in enumerate(VUS)], (T(5, 'il') + .05, 'tampon', .75), (T(5, 'il') + .45, 'ping', .26),
        (P_ - .05, 'tonnerre-loin-1', .22, {'duree': 1.4, 'ferm': .7}), *[(P_ + .55 + .17 * i + .05 * (i % 3), 'pop', .30, {'ton': .85 + .13 * (i % 5), 'pan': (-.5, .4, 0, .6, -.2)[i % 5]}) for i in range(int((T.duree - P_ - 1.0) / .18))]]
VOLUME = [(0, 1.1), (G['lundi'], .9), (G['clap'] - .05, .8), (G['clap'] + .1, 1.05), (T.duree, 1.05)]
def musique(M, P, b, T):
    for n, i, pan, v, r in (('ma', 'marimba', -.25, .8, .25), ('piz', 'pizzicato', .15, .75, .3), ('fl', 'flute', .3, .5, .4), ('glo', 'glockenspiel', -.35, .5, .45), ('cb', 'contrebasse', 0, .95, .15), ('co', 'cordes', 0, .5, .4), ('cor', 'cuivres', .1, .5, .3), ('ha', 'harpe', -.3, .55, .5)): P.piste(n, i, pan, v, r)
    A = [((60, 64, 67), 48), ((65, 69, 72), 41), ((62, 67, 71), 43), ((60, 64, 67), 48)]; TR = [((57, 60, 64), 45), ((55, 60, 63), 48)]; mel = [84, 0, 83, 84, 88, 0, 86, 84, 81, 0, 84, 81, 79, 0, 76, 79]
    def tour(a, z, plein, triste=0):
        n = int((z - a) / B_ + .01)
        for k in range(n):
            t = a + k * B_; no, ba = (TR[(k // 4) % 2] if triste else A[(k // 4) % 4]); P.n('cb', t, B_ * .6, ba + (0 if k % 2 == 0 else 7), .5); [P.n('piz', t + B_ / 2, .2, m, .36) for m in no]; [P.n('ma', t + j * B_ / 2, .25, no[(k + j) % 3] + 12, .34) for j in (0, 1)]
            if not triste: M['poser'](b['bat'], M['grosse'](), t, .26 if k % 2 == 0 else 0); M['poser'](b['bat'], M['frappe'](), t, .12 if k % 2 else 0); M['poser'](b['bat'], M['cymb'](.02, 8500), t + B_ / 2, .06, .4)
            m = mel[k % 16]
            if m and not triste: P.n('fl', t, B_ * .8, m, .42); plein and P.n('glo', t, .8, m + 12, .26); plein and P.n('co', t, B_ * .9, m - 12, .34)
            if triste and k % 2 == 0: P.n('fl', t, B_ * 1.6, (76, 75, 72, 71)[(k // 2) % 4], .30)
            if plein and k % 4 == 0: [P.n('cor', t, B_ * 1.6, m_, .32) for m_ in no]
        return a + n * B_
    tour(.02, G['lundi'] - .1, 1); tour(G['lundi'], G['clap'] - .15, 0, 1); [P.n('ha', G['clap'] - .12 + i * .045, 1.4, m, .44) for i, m in enumerate((60, 64, 67, 72, 76, 79, 84, 88))]; e = tour(X, T.duree - 1.0, 1)
    [P.n('cor', e, .8, m, .46) for m in (60, 64, 67, 72)]; [P.n('co', e, .8, m, .42) for m in (72, 76, 79)]; P.n('glo', e, 1.2, 96, .4); P.n('cb', e, .8, 36, .6); [P.n('ma', e, .6, m, .5) for m in (60, 72, 84)]
