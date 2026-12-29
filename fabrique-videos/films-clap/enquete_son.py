"""Film 7 : la pluie, la sirène, une contrebasse de polar, les flashs, puis la mer."""
from enquete_plans import T, D, VUS, PAR, OUVRE
G = T.G; O_ = G['libre'] + OUVRE; P_ = G['resolu'] + PAR; F_ = [G['rang'] + .02, T(1, 'montage') + .12, T(2, 'la') + .04, T(3, 'la') + .06]
FONDS = [(0, G['rang'], 'pluie-1', .85), (G['rang'], G['resolu'], 'electricite-1', .16, {'filtre': 'lowpass=f=1500'}), (G['resolu'], G['libre'], 'pluie-vitre-1', .42), (G['libre'], O_ + .3, 'nuit-1', .12, {'filtre': 'lowpass=f=700'}), (O_ + .1, T.duree, 'vagues-1', .85, {'ouv': .5})]
SONS = [(0, 'sirene-police-1', .22, {'duree': 2.4, 'ouv': .3, 'ferm': 1.0, 'filtre': 'lowpass=f=1500'}), (.30, 'moniteur-coeur-1', .20, {'duree': 1.8, 'ferm': .3}), *[(x - .02, 'photo-1', .75, {'duree': .5, 'ton': 1 - .04 * i}) for i, x in enumerate(F_)], (G['rang'] + .05, 'porte-metal-couloir-1', .34, {'duree': 1.0, 'ferm': .5}), (G['s1'] + .02, 'passage', .22), (T(1, 'vole') - .03, 'billets-1', .26, {'duree': .7}), (G['s2'] + .25, 'electricite-1', .36, {'duree': .8, 'ferm': .3}), (T(2, 'panne') + .05, 'erreur', .20, {'duree': .4}), (G['s3'] + .02, 'chute-comique-1', .18, {'duree': .8, 'ferm': .4}),
        (G['resolu'] + .02, 'passage', .22), (P_ - .02, 'bonne-reponse', .40, {'duree': 1.0, 'ferm': .5}), (P_ + .02, 'tampon', .60), *[(G['preuves'] + x - .02, 'interrupteur', .85, {'duree': .25}) for x in VUS], *[(G['preuves'] + x + .03, 'pop', .36, {'ton': 1 + .08 * i}) for i, x in enumerate(VUS)], (T(5, 'il') + .05, 'tampon', .85), (T(5, 'il') + .45, 'ping', .26),
        (G['libre'] + max(.05, OUVRE - .55), 'cle-serrure-1', .55, {'duree': .6}), (O_ - .02, 'porte-metal-couloir-1', .80, {'duree': 1.5, 'ferm': .7}), (O_ + .55, 'mouette-1', .30, {'duree': 1.6, 'ferm': .7}), (O_ + .25, 'magie', .24, {'duree': 1.4, 'ferm': .7})]
VOLUME = [(0, .75), (G['rang'] - .05, .8), (G['rang'], 1.0), (G['resolu'], .85), (P_, 1.05), (G['libre'] - .05, 1.05), (G['libre'] + .05, .30), (O_ - .05, .30), (O_ + .1, 1.1), (T.duree, 1.0)]
def musique(M, P, b, T):
    for n, i, pan, v, r in (('cb', 'contrebasse', 0, 1.0, .18), ('pi', 'piano', -.2, .55, .35), ('vi', 'vibraphone', .3, .55, .45), ('tr', 'trompette', .1, .42, .4), ('co', 'cordes', 0, .5, .45), ('piz', 'pizzicato', .15, .6, .3), ('ha', 'harpe', -.3, .6, .5)): P.piste(n, i, pan, v, r)
    B = .52; LI = [38, 41, 43, 45, 48, 47, 45, 41, 43, 46, 50, 48, 45, 43, 41, 40]; AC = [(60, 65, 69), (58, 62, 67), (57, 61, 67), (60, 65, 69)]; fin = G['libre'] - .1; n = int((fin - .15) / B)
    for k in range(n):   # la contrebasse qui marche, les balais, un piano feutré
        t = .15 + k * B; P.n('cb', t, B * .8, LI[k % 16], .62); [M['poser'](b['bat'], M['cymb'](.09, 5200), t + j * B * .66, .055 if j == 0 else .035, .3) for j in (0, 1)]; k % 2 and M['poser'](b['bat'], M['frappe'](), t, .07)
        if k % 4 == 1: [P.n('pi', t + B * .66, .35, m, .30) for m in AC[(k // 4) % 4]]
        if k % 8 == 6: [P.n('vi', t + j * B / 3, .8, m, .30) for j, m in enumerate((77, 74, 69))]
    for t, L_ in ((.2, ((0, 69, .9), (.9, 72, .35), (1.2, 74, 1.1))), (P_, ((0, 74, .22), (.24, 77, .22), (.48, 81, .9)))): [P.n('tr', t + a, d, m, .34) for a, m, d in L_]
    [P.n('piz', x + .02, .3, m, .5) for x in F_ for m in (50, 57, 62)]
    for i, m in enumerate((60, 64, 67, 71, 74, 76, 79, 83, 86, 88)): P.n('ha', O_ + i * .07, 1.6, m, .46)
    [P.n('co', O_ + .15, T.duree - O_ - .4, m, .44) for m in (48, 60, 64, 67, 71, 76)]; [P.n('vi', O_ + .9 + i * .35, 1.2, m, .32) for i, m in enumerate((84, 88, 91))]
