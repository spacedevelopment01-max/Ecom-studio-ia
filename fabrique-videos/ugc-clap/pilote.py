"""La troisième vidéo « filmée au téléphone » : le matin, dans la cuisine ; un carnet, un croissant, et Pilote qui fait la vidéo du jour.
  python3 pilote.py <plan.json> <décors> <écrans> <textes> <la vidéo faite par Clap qui passe sur le téléphone> <sortie.mp4> --carnet <pages> [--de n --a n] [--images s,s…]"""
import montage as M
from plan import CLIC_PILOTE, CROC
from montage import *
CAR = opt('--carnet', ''); d = lambda k, j=0: P[k]['groupes'][j]['debut']; ordi = lambda n: ecran(f'{ECR}/{n}.jpg'); F26 = lambda D_: D_.f * 2400 / D_.h
@functools.lru_cache(40)
def feutre(n):
    T = cv2.imread(f'{CAR}/{n}.png', cv2.IMREAD_UNCHANGED).astype(np.float32); q = np.flatnonzero(T[..., 3].any(0)); return T, q[0], q[-1] + 1
def page(L):
    """la page du carnet : chaque trait [nom, début, durée], qui s'écrit de gauche à droite"""
    F = np.full((2268, 1674, 3), 255., np.float32)
    for n, u in L:
        if u <= 0: continue
        T, a, z = feutre(n); x = z if u >= 1 else int(a + (z - a) * u); k = T[:, a:x, 3:] / 255 * .95; F[:, a:x] = F[:, a:x] * (1 - k) + T[:, a:x, :3] * k
    return F.astype(np.uint8)
trace = lambda t, L: page([(n, 1 if dt is None else (t - a) / dt) for n, a, dt in L if dt is None or t > a])
def carnet(t, L, z, cible, g_, expo=1.0, **o):
    D_ = D('matin-carnet'); u, v = cible; return prise('matin-carnet', D_.C, D_.point('carnet', u, v), t, g_, {'carnet': trace(t, L), 'ordi': ordi('i-avant'), 'tel': noir()}, f=F26(D_) * z, force=.85, bras=.5, encre=('carnet',), flou={'ordi': 2.5, 'tel': 2.0}, expo=expo * 1.13, **o)
@functools.lru_cache(1)
def noir(): return np.full((2366, 1080, 3), 9, np.uint8)
def ecr(u, v, dist, cote, haut, t, g_, n, **o): return pres('ordi', u, v, dist, cote, haut, t, g_, ordi(n), nom='matin-pres', moire=.03, **o)
def croissant(t, k, z, cible, g_, ec, vid, **o):
    D_ = D(f'matin-croissant-{k}'); return prise(f'matin-croissant-{k}', D_.C, np.array(cible, float), t, g_, {'ordi': ordi(ec), 'tel': ecran_tel(video(vid)), 'carnet': trace(t, B_FIN)}, f=F26(D_) * z, force=.7, bras=.3, encre=('carnet',), flou={'ordi': 2.4, 'tel': 1.6, 'carnet': 1.5}, **o)
A_ = [('a-page', 0, None), ('a-souligne', d(0, 1), .28), *[(f'a-coche{i}', d(0, 1) + .30 + x, .16) for i, x in enumerate((0, .22, .44))], ('a-lache', d(0, 2) + .22, .38), ('a-trop', d(0, 2) + .60, .22), ('a-rond', d(0, 3) + .30, .30), ('a-trois', d(0, 3) + .56, .16)]
B_ = [('b-page', 0, None), *[(f'b-{j}', d(1, j) - .02, .38) for j in (1, 2, 3, 4)], ('b-demain', d(1, 5), .45), ('b-pareil', d(1, 6) + .05, .60)]; B_FIN = [(n, 0, None) for n, *_ in B_]
def image(i):
    t = i / FPS; eclat = lambda a: entre(t, [(a, 1.10), (a + .35, 1.0)])
    if t < P[1]['debut'] - .06:   # 1 · le carnet : la chaîne lancée à fond, et tout lâché
        m = d(0, 2) - .1; return carnet(t, A_, entre(t, [(0, 1.26), (m, 1.24), (m + .7, 1.18)]), (.465, entre(t, [(0, .36), (m, .40), (m + .7, .46)])), 3)
    if t < P[2]['debut'] - .06:   # 2 · tout ce qu'il faut refaire chaque jour
        a = P[1]['debut'] - .06; m = d(1, 5); return carnet(t, B_, entre(t, [(a, 1.24), (m - .3, 1.32), (m + .5, 1.20)]), (.49, entre(t, [(a, .36), (m - .3, .44), (m + .6, .47)])), 7, expo=eclat(a))
    if t < P[3]['debut'] - .06:   # 3 · l'ordinateur, à côté
        a = P[2]['debut'] - .06; D_ = D('matin-large'); q = D_.point('ordi', .5, .5); c = D_.point('carnet', .40, 0) + np.array((0, .15, .15)); u = entre(t, [(a, 0), (a + 1.3, 1)]); return prise('matin-large', D_.C, c * (1 - u) + (q + np.array((0, 0, -.35))) * u, t, 11, {'ordi': ordi('i-avant'), 'tel': noir(), 'carnet': trace(t, B_FIN)}, f=F26(D_) * entre(t, [(a, 1.26), (a + 2.6, 1.72)]), force=.9, bras=.4, moire=.02, encre=('carnet',), expo=eclat(a))
    if t < P[4]['debut'] - .06:   # 4 · Pilote : on l'allume, et la vidéo du jour avance toute seule
        a = P[3]['debut'] - .06; m = d(3, 0) + CLIC_PILOTE; e = [d(3, j) - .05 for j in range(1, 6)]
        if t < e[0]: return ecr(entre(t, [(a, .84), (m, .925)]), entre(t, [(a, .15), (m, .10)]), entre(t, [(a, 1.35), (m, .88)]), .2, .1, t, 14, 'i-avant' if t < m else 'i-marche', net=entre(t, [(a, 1.8), (a + .2, 0)]))
        if t < e[1]: return ecr(entre(t, [(e[0], .12), (e[0] + .8, .20)]), .37, entre(t, [(e[0], 1.30), (e[0] + .8, 1.18)]), -.2, .1, t, 17, 'i-marche')
        if t < e[2]: return ecr(.155, .73, entre(t, [(e[1], 1.22), (e[2], 1.05)]), .2, .1, t, 20, 'i-idee' if t < e[1] + .55 else 'i-ecrit')
        if t < e[3]: return ecr(entre(t, [(e[2], .36), (e[2] + .6, .39)]), .74, entre(t, [(e[2], 1.22), (e[3], 1.05)]), -.2, .1, t, 23, 'i-monter')
        if t < e[4]: return ecr(.64, .74, entre(t, [(e[3], 1.15), (e[4], 1.02)]), .2, .1, t, 26, 'i-valide')
        return ecr(entre(t, [(e[4], .80), (e[4] + .9, .85)]), .755, entre(t, [(e[4], 1.15), (e[4] + 1, 1.0)]), -.1, .1, t, 29, 'i-publie')
    if t < P[5]['debut'] - .08:   # 5 · l'ordi allumé, et le croissant qui y passe
        a = P[4]['debut'] - .06; m = d(4, 3); k = sum(t >= m + x for x in CROC); s = max([m + x for x in CROC if t >= m + x], default=-9); z = entre(t, [(a, 1.40), (d(4, 1) + .5, 1.27), (m - .5, 1.24), (m + 1, 1.40)]) * (1 + .035 * max(0, 1 - (t - s) / .12))
        c = entre(t, [(a, 0), (d(4, 1) + .4, 0), (m - .35, 1)]); return croissant(t, k, z, (1.86 + 1.02 * c, .35 - .95 * c, .98 - .53 * c), 32, 'i-publie', 3.0 + t - a, expo=eclat(a))
    a = P[5]['debut'] - .08; D_ = D('matin-carnet'); return carnet(t, [('c-page', 0, None)], entre(t, [(a, 1.10), (a + 2.4, 1.22)]), (.49, .46), 36, expo=eclat(a))   # 6 · et toi ?
def textes(F, t):
    for k, p in enumerate(P):
        G = p['groupes']; suite = P[k + 1]['debut'] if k + 1 < len(P) else 99
        for j, q in enumerate(G):
            z = G[j + 1]['debut'] - .03 if j + 1 < len(G) else min(p['fin'] + .24, suite - .03)
            if q['debut'] - (.03 if k + j else 1) <= t < z: u = min(1, (t - q['debut'] + .05) / .13) if k + j else 1; colle(F, f'{k}-{j}', Y.get(k, 1420), .86 + .14 * (1 - (1 - u) ** 3))
    monte = lambda n, a, z, y: a <= t < z and colle(F, n, y, .8 + .2 * (1 - (1 - min(1, (t - a) / .16)) ** 3))
    monte('lien', d(2, 2), P[2]['fin'] + .16, 430); monte('lien', d(5, 1), 99, 1610); monte('pilote', d(3, 1), P[3]['fin'] + .2, 1570)
Y = {0: 262, 1: 262, 2: 262, 4: 262, 5: 262}
M.image, M.textes = image, textes
if __name__ == '__main__': M.principal()
