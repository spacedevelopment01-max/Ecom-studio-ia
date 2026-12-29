"""Film 9 : une harpe et des cordes de galerie, les pas sur le marbre, l'alarme du micro, puis la fanfare de Clap."""
from musee_plans import T, D, VUS, ARRIVE, MONTRE
G = T.G; B_ = .50; X = G['clap'] + ARRIVE; O_ = G['excuse'] + MONTRE
FONDS = [(0, T.duree, 'laboratoire-1', .10, {'filtre': 'lowpass=f=600'}), (G['page'], G['micro'], 'tic-tac-1', .55), (G['ordi'], G['page'], 'machine-2', .18, {'filtre': 'lowpass=f=1200'})]
SONS = [(.05, 'pas-talons-1', .34, {'duree': 2.0, 'ferm': .5}), (G['entree'] + .75, 'interrupteur', .75, {'duree': .3}), (G['ordi'] - .08, 'passage', .22), (T(1, 'logiciel') - .02, 'clavier', .26, {'duree': 1.1, 'ferm': .3}), (G['page'] - .08, 'passage', .22), (T(2, 'page') + .2, 'cloche-ecole-1', .0), (G['micro'] - .06, 'passage', .22), (G['micro'] + .05, 'laser-1', .22, {'duree': .8, 'ferm': .4}), (T(3, 'Le') - .06, 'choc-peur-1', .24, {'duree': 1.2, 'ferm': .7}), (T(3, 'approcher') - .05, 'erreur', .20, {'duree': .5}),
        (X - .02, 'impact-sourd', .85, {'duree': .7, 'ferm': .4}), (X + .02, 'magie', .40, {'duree': 1.5, 'ferm': .7}), (X + .42, 'impact-sourd', .35, {'duree': .4}), *[(G['cadres'] + x, 'pop', .46, {'ton': 1 + .09 * i}) for i, x in enumerate(VUS)], *[(G['cadres'] + x - .03, 'interrupteur', .55, {'duree': .25}) for x in VUS], (T(5, 'il') + .05, 'tampon', .80), (T(5, 'il') + .45, 'ping', .26),
        (G['excuse'] + .05, 'pas-talons-1', .24, {'duree': 1.4, 'ferm': .4}), (O_ - .02, 'interrupteur', .95, {'duree': .3}), (O_ + .02, 'goutte-verre-1', .40, {'duree': .8, 'ferm': .4}), (O_ + .10, 'magie', .36, {'duree': 1.6, 'ferm': .8}), (T(6, 'temps', fin=True) + .10, 'applaudir-peu-1', .26, {'duree': 1.4, 'ouv': .1, 'ferm': .8})]
SONS = [q for q in SONS if q[2]]
VOLUME = [(0, 1.0), (G['clap'] - .10, .85), (G['clap'], .35), (X - .04, .35), (X, 1.1), (G['excuse'], .95), (O_ - .1, .55), (O_, 1.1), (T.duree, 1.0)]
def musique(M, P, b, T):
    for n, i, pan, v, r in (('cl', 'harpe', -.2, .75, .35), ('piz', 'pizzicato', .2, .7, .35), ('vc', 'violoncelle', -.1, .65, .4), ('co', 'cordes', 0, .55, .45), ('cor', 'cuivres', .1, .6, .35), ('timb', 'timbales', 0, .8, .35), ('ha', 'celesta', .3, .55, .5), ('cb', 'contrebasse', 0, .85, .2)): P.piste(n, i, pan, v, r)
    A = [((60, 64, 67), 48), ((59, 62, 67), 43), ((57, 60, 64), 45), ((55, 59, 64), 40), ((57, 60, 65), 41), ((55, 60, 64), 48), ((57, 60, 65), 41), ((55, 59, 62), 43)]; h = [76, 79, 84, 83, 81, 79, 77, 76, 77, 81, 84, 81, 79, 76, 74, 71]
    def menuet(a, z, plein):
        n = int((z - a) / B_ + .01)
        for k in range(n):
            t = a + k * B_; no, ba = A[(k // 2) % 8]; P.n('cl', t, .3, ba + 12, .40); [P.n('cl', t + j * B_ / 4, .25, no[j % 3] + 12, .28) for j in range(1, 4)]; P.n('cb', t, B_ * .7, ba, .42) if k % 2 == 0 else [P.n('piz', t, .25, m, .30) for m in no]
            P.n('co' if plein else 'cl', t, B_ * .9, h[k % 16], .40)
            if plein: k % 2 == 0 and [P.n('cor', t, B_ * 1.7, m, .34) for m in no]; k % 4 == 0 and P.n('timb', t, .8, ba, .42)
        return a + n * B_
    menuet(.02, G['micro'] - .1, 0); [P.n('co', G['micro'], T(3, fin=True) - G['micro'] + .2, m, .22) for m in (57, 58, 64)]; [P.n('piz', G['micro'] + i * .5, .3, m, .34) for i, m in enumerate((45, 46, 45, 46, 45, 46, 45)) if G['micro'] + i * .5 < G['clap'] - .3]
    [P.n('timb', G['clap'] + i * ARRIVE / 6, .2, 43, .25 + .06 * i) for i in range(6)]; [P.n('ha', X + i * .05, 1.4, m, .42) for i, m in enumerate((60, 64, 67, 72, 76, 79, 84))]; e = menuet(X, G['excuse'] - .1, 1)
    [P.n('vc', G['excuse'], O_ - G['excuse'], m, .36) for m in (43, 50, 59)]; f = menuet(O_, T.duree - 1.0, 1); [P.n('cor', f, .8, m, .46) for m in (60, 64, 67, 72)]; [P.n('co', f, .8, m, .42) for m in (72, 76, 79)]; P.n('timb', f, .9, 48, .6); P.n('cl', f, .8, 84, .5); P.n('cb', f, .8, 36, .6)
