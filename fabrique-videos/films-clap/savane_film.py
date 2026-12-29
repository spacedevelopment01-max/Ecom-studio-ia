"""Film 1, « L'ordinateur sauvage » : l'assemblage. Le ciel photographié, les herbes par couches, l'ordinateur en 3D, l'idée qui vole.
  python savane_film.py tout <dossier> [part/parts]"""
import os, random, sys, pathlib
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from montage import *
import savane_plans as SP, dessins as DS
B = pathlib.Path(os.environ['BANC']); CIEUX = pathlib.Path(os.environ['ATELIER']) / 'reserve/ciels'
OR = lin('#f3b873'); BRUME = np.array([.42, .62, .95], f32)   # la poussière dorée, dans le contre-jour
_L = {}
def pied(f, bas=.075):
    """une touffe dont le pied se perd dans l'ombre du sol, au lieu d'être coupé net"""
    a = lire(f); h = a.shape[0]; y = np.arange(h, dtype=f32)[:, None, None]; y1 = h * (1 - .3 / 9); w = a.shape[1]; x = np.arange(w, dtype=f32)[None, :, None]; b = np.clip(np.minimum(x, w - 1 - x) / (w * .10), 0, 1); a = a * (b * b * (3 - 2 * b)); k = np.clip((y1 - y) / (h * bas), 0, 1); a = a * (k ** .8); a[..., :3] *= .35 + .65 * np.clip((y1 - y) / (h * bas * 2.4), 0, 1); return a
class Monde:
    def __init__(s, nom, libre, n=230, graine=7, bas=420, large=9, prof=(-14, 46), haut=9.0, bh=9.0):
        s.nom = nom; s.ciel = _L.get('C') or _L.setdefault('C', Ciel(CIEUX / 'plains_sunset_4k.hdr', 26, .42)); g = lambda i: B / f'herbes/h{i}.exr'
        s.H, s.b = _L.get('H') or _L.setdefault('H', ([Plan(pied(g(i)), haut, 1 - .3 / 9, .5) for i in range(7)], [Plan(pied(g(i), .035), bh, 1 - .3 / 9, .5) for i in range(7, 10)])); rng = random.Random(graine); s.T = []
        def ajoute(L, n, e0, e1, libre):
            k = 0
            while k < n:
                y = prof[0] + (prof[1] - prof[0]) * rng.random() ** 1.35; x = rng.uniform(-1, 1) * (large + max(0, y + 8) * .42)
                if libre(x, y): continue
                s.T.append((x, y, rng.choice(L), rng.uniform(e0, e1), rng.random() < .5, rng.uniform(0, 6.28))); k += 1
        ajoute(s.H, n, .55, 1.0, libre); ajoute(s.b, bas, .22, .55, lambda x, y: (abs(x) < 1.75 and -1.5 < y < 1.3) or y > 20)
        for _ in range(230):   # un tapis serré, tout près de la caméra
            x, y = rng.uniform(-4.6, 4.6), rng.uniform(-9.5, -1.3)
            if abs(x) > 1.9 or y < -1.6: s.T.append((x, y, rng.choice(s.b), rng.uniform(.16, .34), rng.random() < .5, rng.uniform(0, 6.28)))
        s.T.sort(key=lambda q: -q[1])
def vent(x, y, f, t): return .045 * math.sin(t * 1.5 + x * .3 + y * .2) + .02 * math.sin(t * 3.7 + f)
def herbe(C, cam, m, t, y0, y1):
    for x, y, pl, e, mi, f in m.T:
        if not (y0 <= y < y1): continue
        d = np.hypot(x - cam.p[0], y - cam.p[1]); k = 1 - math.exp(-max(0, d - 9) / 34); g = .62 + .5 * borne((y + 10) / 40)   # au loin : plus clair, plus doré, noyé dans la poussière
        poser(C, cam, pl, (x, y, -.12), vent(x, y, f, t), e, g, mi, (BRUME * .62, .72 * k))
def insectes(C, cam, t, n=16, graine=2):
    """des poussières et des moucherons dans la lumière"""
    r = random.Random(graine)
    for i in range(n):
        x, y, z = r.uniform(-4, 4), r.uniform(-9, 6), r.uniform(.4, 5); a, b, c = (r.uniform(.3, 1.1) for _ in range(3)); f = r.uniform(0, 6.28)
        q = (x + .5 * math.sin(a * t + f), y, z + .3 * math.sin(b * t * 1.3 + f) + .1 * t * c); u, v, d = cam.voir(q)
        if d < .5 or not (0 < u < L and 0 < v < H): continue
        R = max(1.6, cam.flou(d) + .02 / d * cam.F * .3); R = min(R, 26); k = disque(R); h = k.shape[0] // 2; x0, y0 = int(u) - h, int(v) - h; a0, b0, a1, b1 = max(0, x0), max(0, y0), min(L, x0 + k.shape[1]), min(H, y0 + k.shape[0])
        if a1 > a0 and b1 > b0: C[b0:b1, a0:a1] += k[b0 - y0:b1 - y0, a0 - x0:a1 - x0, None] * np.array([.35, .72, 1.1], f32) * min(34, 8 + R * R * .13)
# ---------- les prises : ce qu'il y a devant, l'ordinateur, ce qu'il y a derrière ----------
couloir = lambda x, y: (abs(x) < 1.95 and -14.5 < y < 1.6) or (abs(x) < 2.6 and -3 < y < 1)
_y = np.linspace(0, 1, H, dtype=f32)[:, None, None]; CIEL_ = np.array([.50, .74, 1.12], f32) * (1 - _y) + np.array([.80, .95, 1.06], f32) * _y   # le haut du ciel tire vers l'orange du soir
def astre(C, cam, az=1.5, el=13.5, r=190):
    """le grand soleil du soir, derrière l'animal sur son rocher (un seul plan du film)"""
    a, e = math.radians(az), math.radians(el); x, y, z = cam.voir(cam.p + 100 * np.array([math.sin(a) * math.cos(e), math.cos(a) * math.cos(e), math.sin(e)])); Y, X = np.ogrid[0:H, 0:L]; d = np.sqrt((X - x) ** 2 + (Y - y) ** 2).astype(f32); k = np.clip((r + 2 - d) / 4, 0, 1)[..., None]; C *= 1 - k; C += k * np.array([.12, 1.35, 5.4], f32) + (np.exp(-np.maximum(0, d - r) / 150) * (1 - k[..., 0]))[..., None] * np.array([.02, .16, .55], f32)
class Prise:
    def __init__(s, nom, libre=couloir, expo=1.0, **k): s.nom = nom; s.m = Monde(nom, libre, **k); d = B / f'c-{nom}'; s.c = Clip(d) if d.exists() else None; s.e = Ecrans(d); s.film = DS.Suite(os.environ['FILM']) if nom in ('ouvre', 'fier') else None; s.expo = expo; a = B / 'c-ampoule'; s.a = [Plan(q, 1.0) for q in ()] if not a.exists() else s.ampoule(a)
    def ampoule(s, d): return [lire(f) for f in sorted(d.glob('*.exr'))]
    def cam(s, t): p, v, f, n, o = SP.CAM[s.nom](t); return Camera(p, v, f, n, o * NETTETE)
    def vole(s, C, cam, t, q, h=1.7, incl=0):
        if not s.a: return
        a = s.a[int(round(t * 30)) % len(s.a)]
        if not hasattr(s, '_pa'): s._pa = {}
        k = int(round(t * 30)) % len(s.a)
        if k not in s._pa: s._pa[k] = Plan(a, a.shape[0] / a.shape[1] * 1.0, .5, .5)
        poser(C, cam, s._pa[k], q, 0, h, 1.0, rot=incl)
    def ordi(s, t):
        """l'ordinateur en 3D, avec ce qui s'affiche dessus"""
        I = []; g = SP.YEUX.get(s.nom)
        if 'portable' in s.e.C: I.append(('portable', DS.ecran_icone() if s.nom == 'royal' else DS.yeux(*g(t)), 1.35, 0))
        if 'film' in s.e.C: I.append(('film', s.film((t if s.nom == 'ouvre' else t + SP.D['ouvre']) * 30), 1.0, 1.06))
        return s.e.pose(s.c(t * 30), t * 30, I, .03)
    def __call__(s, t, i=0):
        cam = s.cam(t); r = cam.flou(60); C = s.m.ciel.vu(cam, r); C *= CIEL_[:, :, :]; astre(C, cam) if s.nom == 'royal' else None; herbe(C, cam, s.m, t, 1.0, 99); C = lueur(C, 1.6, .05, 90)
        proie = SP.PROIE.get(s.nom); q = proie(t) if proie else None
        if q and q[1] >= 0: s.vole(C, cam, t, q[:3], q[3] * 2.7, q[4])
        herbe(C, cam, s.m, t, -.35, 1.0)
        if s.nom != 'royal': ombre(C, cam, (0, -.25, 0), 2.3, 1.9, .75)
        if s.c: a = s.ordi(t); rr = cam.flou(max(.5, np.hypot(cam.p[0], cam.p[1] - .75))) if s.nom != 'royal' else 0; sur(C, flouter(a, rr) if rr > .8 else a)
        herbe(C, cam, s.m, t, -6, -.35)
        if q and q[1] < 0: s.vole(C, cam, t, q[:3], q[3] * 2.7, q[4])
        herbe(C, cam, s.m, t, -99, -6); insectes(C, cam, t); C = lueur(C, 1.2, .07, 70); return pellicule(C, i, .92 * s.expo, 1.15, 1.17, (1.03, 1.0, .93))
PR = {'royal': dict(libre=lambda x, y: abs(x) < 3.6 and -18 < y < 3), 'fier': dict(libre=lambda x, y: couloir(x, y) or (.6 < x < 6.0 and -8.5 < y < 1.2))}
_P = {}
NETTETE = 1.9   # les herbes du premier plan gardent un peu de détail
def image(nom, t, i=0):
    if nom not in _P: _P.clear(); _P[nom] = Prise(nom, **PR.get(nom, {}))
    return _P[nom](t, i)
T = SP.T; ST = SousTitres(T.mots()); PL = Plaque(410, True)
def dessus(im, t): return ST(PL(im, t, T(5, 'Clap')) if t >= T.G['royal'] else im, t)
if __name__ == '__main__': lancer(sys.modules['__main__'])
