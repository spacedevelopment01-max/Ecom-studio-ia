"""Film 10 : le coup de feu. Accordéon et guitare de brasserie, la sonnette, la glace, le couteau, la poêle, et la dernière assiette."""
from cuisine_plans import T, D, TICKET, TAC, LEVE, MONTRE
G = T.G; B_ = .40; X = G['pret'] + LEVE; C_ = G['chef']
FONDS = [(G['pincee'], G['pret'], 'friture-1', .55), (G['chef'], G['addition'], 'friture-2', .30), (G['pincee'], G['pret'], 'feu-1', .30), (G['vaisselle'], T.duree, 'robinet', .10, {'filtre': 'lowpass=f=2500'})]
SONS = [(.06, 'sonnette-1', .62, {'duree': 1.2, 'ferm': .7}), (G['passe'] + TICKET, 'papier-froisse-1', .50, {'duree': .4}), (G['passe'] + TICKET + .05, 'interrupteur', .55, {'duree': .25}), (G['fraiche'] + .14, 'goutte-verre-1', .70, {'duree': .6, 'ferm': .3}), (G['releve'] + .05, 'pas-gravier-1', .34, {'duree': 1.2, 'ferm': .3}),
        *[(x - .03, 'lame-tranche-1', 1.0, {'duree': .35, 'ton': 1 + .04 * i}) for i, x in enumerate(TAC)], *[(x, 'couteau-1', .60, {'duree': .3}) for x in TAC], (G['pincee'] + .02, 'magie', .36, {'duree': 1.2, 'ferm': .5}), (X - .02, 'couverts-1', .50, {'duree': .5, 'ferm': .3}), (X + .06, 'clochette', .55, {'duree': 1.2, 'ferm': .7}),
        (C_ + MONTRE, 'pop', .50), *[(C_ + .46 * i + .30, 'passage', .14) for i in range(int(D['chef'] / .46))], (T(5, 'Une') + .02, 'tampon', .80), (T(5, 'Une') + .40, 'sonnette-1', .34, {'duree': .9, 'ferm': .5}), (G['vaisselle'] + .10, 'assiettes-choc-1', .40, {'duree': .9, 'ferm': .4}), (T(6, 'fait') - .05, 'bulles', .34, {'duree': 1.8, 'ferm': .6}), (T(6, 'vaisselle', fin=True) + .15, 'clochette', .45, {'duree': 1.2, 'ferm': .7})]
VOLUME = [(0, 1.0), (G['coupe'] + .1, .95), (TAC[0] - .10, .45), (TAC[2] + .12, .45), (G['pincee'], .95), (X - .06, .45), (X, 1.1), (T.duree, 1.0)]
def musique(M, P, b, T):
    for n, i, pan, v, r in (('ac', 'accordeon', .15, .55, .22), ('gu', 'guitare_nylon', -.3, .75, .18), ('cb', 'contrebasse', 0, .95, .12), ('cl', 'clarinette', .3, .5, .25), ('xy', 'xylophone', -.1, .45, .25), ('cu', 'cuivres', 0, .5, .25)): P.piste(n, i, pan, v, r)
    N_ = {42: 'charleston', 36: 'grosse_caisse', 38: 'caisse_claire', 49: 'cymbale'}; frappe = lambda n, t, f: P.x(t, 'standard', N_[n], f); A = [((57, 60, 64), 45), ((57, 60, 64), 40), ((56, 59, 64), 40), ((56, 62, 64), 47), ((57, 62, 65), 38), ((57, 60, 64), 45), ((56, 59, 62), 40), ((57, 60, 64), 45)]; h = [76, 81, 80, 81, 84, 83, 81, 80, 83, 80, 76, 80, 81, 76, 72, 76, 77, 81, 86, 84, 83, 81, 80, 77, 76, 80, 83, 80, 81, 76, 81, 81]
    def java(a, z, plein, dep=0):
        n = int((z - a) / B_ + .01)
        for k in range(n):
            t = a + k * B_; no, ba = A[((k + dep) // 2) % 8]; P.n('cb', t, B_ * .55, ba if k % 2 == 0 else ba + 7, .55); [P.n('gu', t + B_ / 2, .12, m, .42) for m in no]
            [P.n('ac' if plein or i == 0 else 'xy', t + i * B_ / 2, B_ * .42, h[(2 * (k + dep) + i) % 32], .46) for i in range(2)]; frappe(42, t + B_ / 2, .14)
            if plein: frappe(36, t, .42) if k % 2 == 0 else frappe(38, t, .24)
            if plein and k % 8 == 7: [P.n('cl', t + i * B_ / 4, .1, m, .34) for i, m in enumerate((76, 78, 80, 81))]
        return a + n * B_, n + dep
    e, k = java(.06, X - .15, 0); [P.n('xy', X + i * .05, .4, m, .42) for i, m in enumerate((69, 73, 76, 81, 85, 88))]; frappe(49, X, .32); f, k = java(X, T.duree - .9, 1, 0); [P.n('ac', f, .55, m, .5) for m in (69, 73, 76, 81)]; [P.n('cu', f, .5, m, .34) for m in (57, 61, 64)]; P.n('cb', f, .6, 45, .7); frappe(49, f, .34); frappe(36, f, .5)
