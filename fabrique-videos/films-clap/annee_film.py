"""Film 6 : l'assemblage. La nuit étoilée, la neige qui tombe, le feu d'artifice, les confettis, la vraie vidéo sur le téléphone."""
import os, sys, pathlib
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from montage import *
from effets import *
import annee_plans as SP
B = pathlib.Path(os.environ['BANC']); CIEUX = pathlib.Path(os.environ['ATELIER']) / 'reserve/ciels'; T = SP.T; G = T.G; _P = {}; _K = {}
def prise(n):
    if n not in _P: _P.clear(); _P[n] = (Clip(B / f'c-{n}'), Ecrans(B / f'c-{n}'))
    return _P[n]
ciel = lambda: _K.get('c') or _K.setdefault('c', Ciel(CIEUX / 'rogland_clear_night_4k.hdr', 0, 1.0))
film = lambda i: (_K.get('s') or _K.setdefault('s', DS.Suite(os.environ['FILM'])))(i)
clin = lambda t, *I: min([1] + [1 - .97 * math.exp(-((t - i) / .06) ** 2) for i in I])
FEUX = {'promis': [(-.02, 250, 330, 330, OR_), (.70, 830, 250, 300, BLEU_), (1.35, 520, 200, 320, ROSE_)], 'feux': [(.05, 200, 640, 330, OR_), (.40, 900, 560, 360, ROSE_), (.95, 540, 480, 300, VERT_), (1.35, 170, 520, 380, BLEU_), (1.75, 880, 700, 340, OR_), (2.15, 520, 560, 420, ROSE_), (2.65, 230, 620, 340, OR_), (2.95, 860, 520, 400, BLEU_), (3.4, 540, 600, 420, OR_), (3.9, 250, 540, 360, ROSE_), (4.2, 850, 600, 380, VERT_)]}
def image(n, t, i=0):
    c, e = prise(n); k = t * 30; p, v, f, net, o = SP.CAM[n](t); cam = Camera(p, v, f, net, o); a = c(k); C = ciel().vu(cam, min(10, cam.flou(200) * .5)) ** 1.45 * np.array([1.15, .62, .42], f32) * .42 + np.array([.030, .012, .006], f32); lum = np.zeros(3, f32); expo, sat = {'b26': 1.05, 'clap': 1.05, 'cadeaux': 1.05, 'feux': 1.08}.get(n, 1.18), 1.12
    if n in FEUX: lum = feu_artifice(C, t, FEUX[n])
    if n in ('brise', 'feux'): a = e.pose(a, k, [('film', film((t if n == 'feux' else max(0, t - SP.CASSE)) * 30 + (60 if n == 'feux' else 0)), 1.15, 0)], .05)
    if n == 'clap':
        q = t - SP.MOT + .04; im = DS.yeux((.45 * math.sin(t * 2.4), .1), clin(t, .62), 'faim') if q < 0 else DS.ecran_icone(taille=.27 * (1 + .25 * math.exp(-q * 9))); a = e.pose(a, k, [('portable', im, 1.4, 0)], .03)
    if n == 'feux': a = e.pose(a, k, [('portable', DS.yeux((0, 0), 1, 'content'), 1.4, 0)], .03)
    sur(C, a * np.array([*(1 + lum * .22), 1], f32) if lum.any() else a)
    if n == 'cadeaux':
        q = [e_[:2] for e_ in ()]; P = []
        for x, (px, py, pz) in zip(SP.OUVRE, ((-1.42, 3.0, 4.0), (1.42, 3.0, 4.0), (-1.42, 0, 1.9), (1.42, 0, 1.9))): s = cam.voir((px, py, pz)); P.append((x, s[0], s[1], .55))
        confettis(C, t, P, 60)
    if n == 'feux': confettis(C, t, [(T(6, 'vrai') - G['feux'], 220, 1500, 1.25), (T(6, 'vrai') - G['feux'] + .06, 880, 1500, 1.25)], 90)
    if n == 'brise' and t > SP.CASSE:   # la poudre de glace
        w = t - SP.CASSE; r = random.Random(4); P = []
        for j in range(26): g = r.uniform(0, 6.28); d = r.uniform(1.5, 5) * (1 - math.exp(-w * 3)); P.append(((math.cos(g) * d, -1.0, 2.6 + math.sin(g) * d), .7 + 1.6 * w ** .6, .36 * math.exp(-w * 3.2) * min(1, w * 20), g, j, (1.1, 1.0, .9), (.55, .45, .38)))
        fumee(C, cam, P); C += np.array([1.3, 1.15, 1.0], f32) * .55 * math.exp(-w * 16)
    neige(C, cam, G[n] + t, {'b25': 760, 'b26': 640}.get(n, 380), {'b25': 5.5, 'b26': 3.2, 'glace': 2.4}.get(n, .5), {'b25': .75, 'b26': .8}.get(n, .9)); tein = (.94, 1.0, 1.07) if n in ('b26', 'b25', 'glace') else (1.03, 1.0, .97)
    if n in ('b26', 'b25'): sat = .92
    C = lueur(C, 1.0, .10, 90); return pellicule(C, i, expo, 1.12, sat, tein, .32)
ST = SousTitres(T.mots()); PL = Plaque(395)
def dessus(im, t): return ST(PL(im, t, T(5, 'il')) if t >= G['brise'] else im, t)
if __name__ == '__main__': lancer(sys.modules['__main__'])
