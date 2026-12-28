"""La deuxième vidéo « filmée au téléphone » : le soir, un anneau de lumière, un téléphone prêt à filmer… et personne devant.
  python3 visage.py <plan.json> <décors> <écrans> <textes> <vidéos, séparées par des virgules : facteur,piscine,saumon,quiz,peur> <sortie.mp4> [--de n --a n] [--images s,s…]"""
import montage as M
from plan import STYLES, THEMES
from montage import *
VID = VID.split(','); FACTEUR, PISCINE, SAUMON, QUIZ, PEUR = range(5); CAP = {}
def video(n, s):
    k = max(0, int(s * 30 + 1e-6)); c = CAP.get(n)
    if c is None or k < c[1]: c = CAP[n] = [cv2.VideoCapture(VID[n]), -1, None]; c[0].set(cv2.CAP_PROP_POS_FRAMES, 0)
    while c[1] < k: ok, im = c[0].read(); c[1] += 1; c[2] = im if ok else c[2]
    return c[2] if c[2].shape[1] == 1080 else cv2.resize(c[2], (1080, 1920), interpolation=cv2.INTER_CUBIC)
camera = functools.lru_cache(2)(lambda k: cv2.imread(f'{TXT}/camera-{k}.png')[..., :3])
def glisse(A, B, u):
    """le pouce fait défiler : l'ancienne vidéo monte, la nouvelle arrive dessous"""
    if u <= 0: return A
    if u >= 1: return B
    u = 1 - (1 - u) ** 3; d = int(round(u * A.shape[0])); return np.vstack([A[d:], B[:d]])
@functools.lru_cache(12)
def page(n, y):
    """une page de Clap, défilée de y points : le haut de la page reste collé en haut, comme dans l'appli"""
    P_ = cv2.imread(f'{ECR}/{n}.jpg'); F = P_[y * 2:y * 2 + 1400].copy(); F[:120] = P_[:120]; return F
SW = .30; ordi = lambda n: ecran(f'{ECR}/{n}.jpg')
tel = lambda n, s: ecran_tel(video(n, s))
fr = lambda n, u, v, dist, cote, haut, t, g_, im, **o: pres('ordi', u, v, dist, cote, haut, t, g_, im, nom='soir-pres', moire=.03, **o)
def dans_anneau(t, a, im, z0, z1, d, g_, **o):
    """le téléphone dans son anneau ; on se rapproche (au zoom) en « d » secondes"""
    D_ = D('soir-tel'); q = D_.point('tel', .5, .5); return prise('soir-tel', D_.C, q + np.array((0, 0, .075)), t, g_, {'tel': im}, f=D_.f * 2400 / D_.h * entre(t, [(a, z0), (a + d, z1)]), force=.75, bras=0.0, **o)
def large(t, a, im, tel_, z0, z1, d, g_, vers=(-1.0, .5, 2.55), **o):
    D_ = D('soir-anneau'); return prise('soir-anneau', D_.C, np.array(vers, float), t, g_, {'tel': tel_, 'ordi': im}, f=D_.f * 2400 / D_.h * entre(t, [(a, z0), (a + d, z1)]), force=.9, bras=.25, flou={'ordi': 2.2}, **o)
def bureau(t, a, im, z0, z1, d, g_, u=(.5, .5), v=(.6, .6), **o):
    D_ = D('soir-ordi'); return prise('soir-ordi', D_.C, D_.point('ordi', entre(t, [(a, u[0]), (a + d, u[1])]), entre(t, [(a, v[0]), (a + d, v[1])])), t, g_, {'ordi': im}, f=D_.f * 2400 / D_.h * entre(t, [(a, z0), (a + d, z1)]), force=.9, bras=.35, moire=.02, **o)
def image(i):
    t = i / FPS; d = lambda k, j=0: P[k]['groupes'][j]['debut']; eclat = lambda a: entre(t, [(a, 1.10), (a + .35, 1.0)])
    if t < d(0, 2) - .06: return large(t, 0, ordi('p-fini'), ecran_app(0), 1.0, 1.22, d(0, 2), 3)   # 1 · tout est prêt pour filmer… et personne devant
    if t < P[1]['debut'] - .06:   # 2 · le visage qu'on cache
        a = d(0, 2) - .06; m = d(0, 3) - .04; return dans_anneau(t, a, ecran_app(t >= m), .90, .97, P[1]['debut'] - a, 6, expo=eclat(a))
    if t < P[4]['debut'] - .06:   # 3 · trois vidéos, qu'on fait défiler
        a = P[1]['debut'] - .06; b, c = P[2]['debut'] - .08, P[3]['debut'] - .08; im = tel(FACTEUR, 11.3 + t - a); im = glisse(ecran_app(1), im, (t - a) / SW)
        if t >= b: im = glisse(im, tel(PISCINE, .2 + t - b), (t - b) / SW)
        if t >= c: im = glisse(im if t - c < SW else im, tel(SAUMON, .3 + t - c), (t - c) / SW)
        return dans_anneau(t, a, im, .97, 1.05, P[4]['debut'] - a, 6)
    if t < X0: a = P[4]['debut'] - .06; return bureau(t, a, ordi('p-fini'), 1.12, 1.62, X0 - a, 9, (.5, .66), (.6, .62), expo=eclat(a))   # 4 · l'ordinateur, et les trois vidéos dans Clap
    if t < P[5]['debut'] - .05: return ('plein', video(FACTEUR, min(t - X0, X1 - X0)).copy())   # 5 · un extrait, avec son vrai son
    if t < d(5, 2) - .05:   # 6 · on choisit ses thèmes
        a = P[5]['debut'] - .05; m = a + 1.0; k = sum(t >= P[5]['debut'] + x for x in THEMES); return fr('', entre(t, [(a, .64), (m + .5, .665)]), entre(t, [(a, .30), (m + .5, .36)]), entre(t, [(a, 1.95), (m + .6, 1.62)]), .2, .1, t, 13, page(f'c-themes-{k}', 310), expo=eclat(a))
    if t < P[6]['debut'] - .05:   # 7 · et ses styles
        a = d(5, 2) - .05; k = sum(t >= a + .05 + x for x in STYLES); return fr('', entre(t, [(a, .22), (a + 1.0, .52)]), entre(t, [(a, .34), (a + 1.2, .42)]), entre(t, [(a, 1.40), (a + 1.3, 1.62)]), -.2, .1, t, 16, page(f'c-styles-{k}', 330))
    if t < P[7]['debut'] - .05:   # 8 · le champ reste vide, un clic : Clap cherche l'idée
        a = P[6]['debut'] - .05; m = d(6, 1) + .30
        if t < m: return fr('', entre(t, [(a, .27), (m - .1, .235)]), entre(t, [(a, .46), (m - .1, .52)]), entre(t, [(a, 1.75), (m, 1.42)]), .25, .1, t, 20, ordi('vide-000' if t < m - .24 else 'vide-clic'), net=entre(t, [(a, 2.0), (a + .2, 0)]))
        return fr('', .15, entre(t, [(m, .72), (m + 1, .76)]), entre(t, [(m, 1.25), (m + 1.2, 1.02)]), .2, .1, t, 22, ordi('p-cherche-1' if t < m + .6 else 'p-cherche-2'))
    if t < P[8]['debut'] - .06:   # 9 · l'histoire, les images, la voix, le montage
        if t < d(7, 2) - .05: a = P[7]['debut'] - .05; return fr('', entre(t, [(a, .60), (a + 1.8, .64)]), .65, entre(t, [(a, 1.5), (a + 1.8, 1.22)]), .3, .08, t, 24, ordi('v-texte'))
        if t < d(7, 3) - .05: a = d(7, 2) - .05; return fr('', entre(t, [(a, .44), (a + 1.0, .66)]), .46, 1.42, -.2, .05, t, 27, ordi('v-deroule'))
        if t < d(7, 4) - .05: a = d(7, 3) - .05; k = 1 if t < a + .25 else 2 if t < a + .5 else 3; return fr('', .27, .74, entre(t, [(a, 1.25), (a + 1, 1.12)]), .25, .1, t, 30, ordi(f'p-voix-{k}'))
        a = d(7, 4) - .05; m = a + .52
        if t < m: return fr('', .40, .73, entre(t, [(a, 1.22), (m, 1.12)]), .2, .1, t, 33, ordi('p-monter-1' if t < a + .2 else 'p-monter-2'))
        return fr('', .755, .74, entre(t, [(m, 1.12), (m + .5, 1.0)]), -.1, .1, t, 34, ordi('p-fini'))   # la vidéo est là, validée
    if t < P[9]['debut'] - .06: a = P[8]['debut'] - .06; return bureau(t, a, ordi('p-fini'), 1.30, .98, 2.6, 36, (.6, .42), (.6, .52), expo=eclat(a))   # 10 · Clap, sur l'ordi
    a = P[9]['debut'] - .06; q, r = d(9, 2) - .10, d(9, 3) - .06   # 11 · et toi ?
    if t < q - .12: return large(t, a, ordi('p-fini'), tel(PISCINE, 3.0 + t - a), 1.06, 1.24, q - a, 39, expo=eclat(a))
    im = glisse(tel(PISCINE, 3.0 + t - a), tel(QUIZ, .5 + t - q), (t - q) / SW)
    if t >= r: im = glisse(im, tel(PEUR, .6 + t - r), (t - r) / SW)
    return dans_anneau(t, q - .12, im, .97, 1.05, DUREE - q, 41)
def ecran_app(k):
    """l'appareil photo du téléphone, tourné vers soi : le contour d'un visage, et personne (ou un singe qui se cache)"""
    T = camera(int(k)).copy(); T[:190] = (T[:190] * .55).astype(np.uint8); return T
def textes(F, t):
    for k, p in enumerate(P):
        G = p['groupes']; suite = P[k + 1]['debut'] if k + 1 < len(P) else 99
        for j, q in enumerate(G):
            z = G[j + 1]['debut'] - .03 if j + 1 < len(G) else min(p['fin'] + .24, suite - .03, X0 if k == 4 else 99)
            if q['debut'] - (.03 if k + j else 1) <= t < z: u = min(1, (t - q['debut'] + .05) / .13) if k + j else 1; colle(F, f'{k}-{j}', Y.get(k, 1420), .86 + .14 * (1 - (1 - u) ** 3))
    if X0 <= t < X1: colle(F, 'faite', 1640)
    if P[7]['debut'] <= t < P[7]['fin'] + .1: colle(F, 'accelere', 235)
    b = P[8]['groupes'][0]['debut'] + .3
    if b <= t < P[8]['fin'] + .15: u = min(1, (t - b) / .16); colle(F, 'lien', 385, .8 + .2 * (1 - (1 - u) ** 3))
Y = {0: 262, 1: 262, 2: 262, 3: 262, 9: 262}
M.image, M.textes = image, textes
if __name__ == '__main__': M.principal()
