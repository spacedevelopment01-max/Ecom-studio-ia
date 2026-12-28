"""La quatrième vidéo « filmée au téléphone » : dans le train. Quatre vidéos sur le téléphone : laquelle tu regardes ? Les quatre viennent de Clap.
  python3 train.py <plan.json> <décors> <écrans> <textes> <quiz,peur,course,dessin> <sortie.mp4> --paysage <vidéo du paysage> --grille <la grille des 37 styles> [--de n --a n] [--images s,s…]"""
import montage as M
from plan import STYLE_T as STYLE, THEME_T as THEME
from montage import *
VID = VID.split(','); CAP = {}; PAYS, GRILLE = opt('--paysage', ''), opt('--grille', ''); d = lambda k, j=0: P[k]['groupes'][j]['debut']; ordi = lambda n: ecran(f'{ECR}/{n}.jpg'); F26 = lambda D_: D_.f * 2400 / D_.h
def lire(f, s):
    """l'image de la vidéo f à l'instant s (on avance dans le fichier, on ne le relit que pour revenir en arrière)"""
    k = max(0, int(s * 30 + 1e-6)); c = CAP.get(f)
    if c is None or k < c[1] or k > c[1] + 90: c = CAP[f] = [cv2.VideoCapture(f), k - 1, None]; c[0].set(cv2.CAP_PROP_POS_FRAMES, k)
    while c[1] < k: ok, im = c[0].read(); c[1] += 1; c[2] = im if ok else c[2]
    return c[2]
DEBUTS = (.4, .3, 2.4, .2)   # le moment de chaque vidéo où on arrive : il s'y passe quelque chose tout de suite
def plein(n, s): im = lire(VID[n], DEBUTS[n] + s); return im if im.shape[1] == 1080 else cv2.resize(im, (1080, 1920), interpolation=cv2.INTER_CUBIC)
badge = functools.lru_cache(8)(lambda n: (lambda T: T[:, (T.shape[1] - 176) // 2:(T.shape[1] + 176) // 2])(CAL(f'n{n + 1}')))
def pose(F, n, x, y, e=1.0):
    """la pastille jaune avec le numéro"""
    T = badge(n); q = np.flatnonzero(T[..., 3].any(1)); T = T[q[0]:q[-1] + 1]
    if e != 1: T = cv2.resize(T, None, fx=e, fy=e, interpolation=cv2.INTER_AREA)
    h, w = T.shape[:2]; x, y = int(x - w / 2), int(y - h / 2); a = T[..., 3:] / 255; F[y:y + h, x:x + w] = (F[y:y + h, x:x + w] * (1 - a) + T[..., :3] * a).astype(np.uint8); return F
CASES = ((0, 0), (1, 0), (0, 1), (1, 1))
def quatre(s, choix=None):
    """les quatre vidéos côte à côte, chacune son numéro ; choix = celle qu'on nomme"""
    F = np.full((1920, 1080, 3), 12, np.uint8)
    for n, (i, j) in enumerate(CASES):
        x, y = i * 544, j * 964; im = cv2.resize(lire(VID[n], DEBUTS[n] + s), (536, 956), interpolation=cv2.INTER_AREA)
        if choix is not None and n != choix: im = (im * .45).astype(np.uint8)
        F[y:y + 956, x:x + 536] = im
        if n == choix: cv2.rectangle(F, (x + 7, y + 7), (x + 528, y + 948), (46, 212, 255), 14)
        pose(F, n, x + 100, y + 850, 1.0 if n == choix or choix is None else .85)
    return F
def ouvre(A, B, n, u):
    """la vidéo n quitte la grille et prend tout l'écran"""
    if u >= 1: return B
    u = 1 - (1 - max(0, u)) ** 3; i, j = CASES[n]; x, y, w, h = i * 544 * (1 - u), j * 964 * (1 - u), 536 + 544 * u, 956 + 964 * u; F = A.copy(); x, y, w, h = map(round, (x, y, w, h)); im = cv2.resize(B, (w, h), interpolation=cv2.INTER_AREA); F[y:y + h, x:x + w] = im[:1920 - y, :1080 - x]; return F
def glisse(A, B, u):
    """le pouce fait défiler : l'ancienne vidéo monte, la nouvelle arrive dessous"""
    if u <= 0: return A
    if u >= 1: return B
    u = 1 - (1 - u) ** 3; h = int(round(u * A.shape[0])); return np.vstack([A[h:], B[:h]])
def tel4(n, s): return pose(plein(n, s).copy(), n, 158, 1745, 1.25)
AU_LOIN = [(-30.2, 40, 27.4), (30.2, 40, 27.4), (30.2, 40, -6.5), (-30.2, 40, -6.5)]   # le paysage : un grand écran, très loin derrière la vitre
def rails(t, force=1.0): return 1 + force * (.018 * math.sin(t * 5.1) * math.sin(t * 1.3) + .012 * math.sin(t * 11.7))   # la lumière qui bouge un peu quand on roule
def tel(t, im, z, g_, ec='p-fini', vers=(0, 0, 0), s=None, **o):
    D_ = D('train-tel'); e = o.pop('expo', 1.0) * rails(t); return prise('train-tel', D_.C, D_.point('tel', .5, .5) + np.array(vers, float), t, g_, {'tel': ecran_tel(im), 'ordi': ordi(ec)}, f=F26(D_) * z, force=.8, bras=.35, flou={'ordi': 3.0}, dehors=(lire(PAYS, t if s is None else s), AU_LOIN, 5.0), expo=e, **o)
def large(t, ec, im, z, g_, vers=(0, 0, 0), s=None, **o):
    D_ = D('train-large'); e = o.pop('expo', 1.0) * rails(t); return prise('train-large', D_.C, np.array((.42, .05, 1.62)) + np.array(vers, float), t, g_, {'ordi': ordi(ec), 'tel': ecran_tel(im)}, f=F26(D_) * z, force=.9, bras=.35, moire=.015, reflet=.34, dehors=(lire(PAYS, t if s is None else s), AU_LOIN, 1.0), expo=e, **o)
def ecr(u, v, dist, cote, haut, t, g_, im, **o): return pres('ordi', u, v, dist, cote, haut, t, g_, im, nom='train-pres', moire=.03, dehors=(lire(PAYS, t), AU_LOIN, 3.0), **o)
@functools.lru_cache(12)
def page(n, y):
    """une page de Clap, défilée de y points : le haut de la page reste collé en haut, comme dans l'appli"""
    P_ = cv2.imread(f'{ECR}/{n}.jpg'); F = P_[y * 2:y * 2 + 1400].copy(); F[:120] = P_[:120]; return F
SW = .28
def image(i):
    t = i / FPS; eclat = lambda a: entre(t, [(a, 1.10), (a + .35, 1.0)]); B = [d(1, 0) - .06, *[d(1, j) - .10 for j in (1, 2, 3)]]
    if t < P[2]['debut'] - .06:   # 1 · les quatre, puis chacune son tour
        z = entre(t, [(0, 1.10), (B[0] - .2, 1.18), (B[0] + .35, 1.38), (P[2]['debut'], 1.46)]); im = quatre(t)
        if t >= B[0]: im = ouvre(im, tel4(0, t), 0, (t - B[0]) / .26)
        for n in (1, 2, 3):
            if t >= B[n]: im = glisse(im, tel4(n, t - B[n]), (t - B[n]) / SW)
        return tel(t, im, z, 3, vers=(0, 0, entre(t, [(0, .09), (B[0] + .35, .115)])), expo=entre(t, [(0, 1.06), (.4, 1.0)]))
    if t < P[3]['debut'] - .06: a = P[2]['debut'] - .06; return large(t, 'p-fini', quatre(t - a + 1.0), entre(t, [(a, 1.42), (a + 2.6, 1.08)]), 9, vers=(entre(t, [(a, .30), (a + 2.4, 0)]), 0, entre(t, [(a, -.52), (a + 2.4, -.05)])), expo=eclat(a))   # 2 · le même logiciel, sur l'ordinateur juste à côté
    if t < d(3, 2) - .06: a = P[3]['debut'] - .06; return tel(t, lire(GRILLE, min(t - a, 2.5)), entre(t, [(a, 1.38), (a + 2.4, 1.48)]), 14, vers=(0, 0, .115), expo=eclat(a))   # 3 · les 37 styles défilent
    if t < d(3, 3) - .05: a = d(3, 2) - .06; k = sum(t >= a + x for x in STYLE); return ecr(entre(t, [(a, .24), (a + 1.1, .50)]), entre(t, [(a, .34), (a + 1.1, .42)]), entre(t, [(a, 1.42), (a + 1.2, 1.60)]), -.2, .1, t, 16, page(f'c-styles-{k}', 330))
    if t < d(3, 4) - .05: a = d(3, 3) - .05; k = sum(t >= a + x for x in THEME); return ecr(entre(t, [(a, .64), (a + 1.2, .665)]), entre(t, [(a, .30), (a + 1.2, .36)]), entre(t, [(a, 1.85), (a + 1.2, 1.62)]), .2, .1, t, 19, page(f'c-themes-{k}', 310))
    if t < P[4]['debut'] - .06:   # 4 · il fait tout le reste : en accéléré, le paysage file et la vidéo avance
        a = d(3, 4) - .05; T = P[4]['debut'] - .06 - a; k = min(7, int((t - a) / T * 8)); return large(t, ('p-idee-1', 'p-idee-3', 'p-voix-1', 'p-voix-2', 'p-voix-3', 'p-monter-1', 'p-monter-2', 'p-fini')[k], plein(3, 5 + t - a), entre(t, [(a, 1.75), (a + T, 1.95)]), 22, vers=(-1.15, 0, -.30), s=2 + (t - a) * 5, expo=eclat(a))
    if t < P[5]['debut'] - .06: a = P[4]['debut'] - .06; return large(t, 'p-fini', quatre(t - a + 2.0), entre(t, [(a, 1.30), (a + 3.6, 1.0)]), 27, s=20 + t - a if t > 22 else None, vers=(entre(t, [(a, -.35), (a + 3.4, 0)]), 0, entre(t, [(a, -.25), (a + 3.4, .05)])), expo=eclat(a))   # 5 · Clap, sur l'ordi
    a = P[5]['debut'] - .06; q = [d(5, j) - .03 for j in (2, 3, 4, 5)]; c = sum(t >= x for x in q) - 1; c = None if c < 0 or t > P[5]['fin'] + .22 else c; return tel(t, quatre(t - a + .6, c), entre(t, [(a, 1.16), (a + 3.4, 1.28)]), 33, vers=(0, 0, .02), s=6 + t - a, expo=eclat(a))   # 6 · alors, laquelle ?
def textes(F, t):
    for k, p in enumerate(P):
        G = p['groupes']; suite = P[k + 1]['debut'] if k + 1 < len(P) else 99
        for j, q in enumerate(G):
            z = G[j + 1]['debut'] - .03 if j + 1 < len(G) else min(p['fin'] + .24, suite - .03)
            if q['debut'] - (.03 if k + j else 1) <= t < z: u = min(1, (t - q['debut'] + .05) / .13) if k + j else 1; colle(F, f'{k}-{j}', Y.get((k, j), Y.get(k, 262)), .86 + .14 * (1 - (1 - u) ** 3))
    def monte(n, a, z, y):
        if a <= t < z: u = min(1, (t - a) / .16); colle(F, n, y, .8 + .2 * (1 - (1 - u) ** 3))
    monte('accelere', d(3, 4) - .05, P[4]['debut'] - .06, 1560); monte('lien', d(4, 0) + .25, P[4]['fin'] + .2, 1600); monte('lien', d(5, 2), 99, 1640)
Y = {2: 1420, 4: 1430, (3, 2): 1420, (3, 3): 1420, (3, 4): 1420, (3, 5): 1420}
M.image, M.textes = image, textes
if __name__ == '__main__': M.principal()
