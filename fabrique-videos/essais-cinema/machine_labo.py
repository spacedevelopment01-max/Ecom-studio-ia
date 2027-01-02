"""Le labo du moteur : air poussiéreux dans la lumière, étincelles quand il s'ouvre, flammes au-dessus des pistons, chaleur au redémarrage. python machine_labo.py <dossier exr> <dossier png> <images> [--plein]"""
import sys, os, pathlib; sys.path.insert(0, str(pathlib.Path(__file__).parent))
import labo; from labo import *
from courbes import bout
M = bout('machine.py', 'DUREE', 'def matieres', np=np, math=math, N=lambda s: s.split()); M.update(bout('machine.py', 'ORDRE = [', 'def anime(K)', np=np, math=math, **{k: v for k, v in M.items() if k.isupper()}))
vue, leve, tours, eclats_de, piece, BOUM, COURSE, RECUL, REMONTE, FEU, XC, ZC = (M[k] for k in ('vue', 'leve', 'tours', 'eclats_de', 'piece', 'BOUM', 'COURSE', 'RECUL', 'REMONTE', 'FEU', 'XC', 'ZC')); IPS = 24; SU = None
def jet(x, C, n, vmin, vmax, k, g, sens=(0, 0, 0), ouv=1., gr=9.8):
    r = np.random.default_rng(g); d = r.normal(0, ouv, (n, 3)) + np.array(sens); d /= np.linalg.norm(d, axis=1, keepdims=True); v = d * (r.random(n) ** 1.6 * (vmax - vmin) + vmin)[:, None]; e = (1 - math.exp(-k * x)) / k; P = C + r.normal(0, .25, (n, 3)) * np.array([2., 2.6, 1.6]) + v * e; P[:, 2] -= gr / 2 * x * x; V = v * math.exp(-k * x); V[:, 2] -= gr * x; return P, V, r.random(n)
def poussiere(t, cam, n=7000, L=26., g=2):
    r = np.random.default_rng(g); B = r.random((n, 3)) * L; a = r.uniform(0, 6.28, (n, 3)); P = (B + np.stack([.25 * np.sin(t * .5 + a[:, 0]), .25 * np.sin(t * .4 + a[:, 1]), .12 * t + .2 * np.sin(t * .6 + a[:, 2])], 1) - cam.o + L / 2) % L - L / 2 + cam.o; return P, np.zeros((n, 3)), r.random(n)
PI, TAU = math.pi, 2 * math.pi; LIEUX = [(y + .10, 1, k) for k, y in enumerate((-2.2, -.83, .5, 1.84))] + [(y - .02, -1, k) for k, y in enumerate((-2.16, -.79, .52, 1.86))]
def place_des_pistons(t):
    """le dessus de chaque piston à l'instant t (le même calcul que la scène), et l'axe de son cylindre"""
    e = M['ouvert'](t, .02); z0 = (M['AXE'] - ZC) * (1 - e) + leve(t) + .10 * e * math.sin(t * 1.1 + .02 * 17); a = tours(t); R = []
    for y, cote, k in LIEUX: ph = PI / 2 if k in (1, 2) else -PI / 2; _, _, px, pz, _ = piece(cote, ph - a); R.append((np.array([XC + px + cote * .42, y, z0 + ZC + pz + .42]), np.array([cote * .7071, 0, .7071])))
    return R
def explosion(t, j, n=9000):
    """une vraie boule de feu au-dessus du piston j : elle part d'un coup, roule sur elle-même, rougit, puis s'éteint"""
    tr = tours(t) / TAU * 2; ph = (tr - M['ORDRE'][j] / 2) % 4 / 4
    if ph > .5 or not COURSE - 1.2 < t < REMONTE: return None
    vit = (tours(t + .02) - tours(t - .02)) / .04 / TAU * 2 / 4; x = ph / max(vit, .2); r = np.random.default_rng(300 + j * 7 + int((tr - M['ORDRE'][j] / 2) // 4)); vie = .20 + .50 * r.random(n) ** 1.3; q = x / vie; C, ax = place_des_pistons(t)[j]; u = np.cross(ax, [0, 1, 0]); w = np.array([0., 1, 0])
    an = r.uniform(0, TAU, n); ra = .56 * np.sqrt(r.random(n)); v = 2.6 + 8.5 * r.random(n) ** 1.8; ec = (1 - np.exp(-4.2 * x)) / 4.2; h_ = v * ec; et = 1 + .9 * h_; P = C + ax * h_[:, None] + (u[None] * np.cos(an)[:, None] + w[None] * np.sin(an)[:, None]) * (ra * et)[:, None]
    g = r.integers(0, 26, n); c = r.normal(0, 1, (26, 3)); P += c[g] * (.10 + .34 * h_)[:, None] * .42 + np.stack([np.sin(P[:, 2] * 5 + an + x * 9), np.sin(P[:, 0] * 5 + x * 8), np.cos(P[:, 1] * 5 - x * 10)], 1) * (.05 + .11 * h_)[:, None]; P[:, 2] += 1.1 * x * x
    return P, ax * v[:, None] * np.exp(-4.2 * x), q, h_, C
def developpe(i):
    t = i / IPS; img, z = SU(i); q = img[..., 0]; q = np.clip((q - .9) / 1.2, 0, 1) * np.clip((q / np.maximum(img[..., 1], 1e-3) - 2.2) / 1.5, 0, 1); img = img * (1 - q[..., None] * np.array([.52, .70, .80])); h, l = z.shape; e = h / 1280; o, v, fo, ro = vue(t); cam = Cam(o, v, fo, l, h, ro); g = leve(t); zz = np.minimum(z, 120.); img = brume(img, zz, (.030, .034, .042), 150)
    P, V, u = poussiere(t, cam); img = grains(img, z, cam, P, V, .006 + .006 * u, np.array([.55, .50, .46]) * (.3 + 1.1 * u[:, None]), alpha=.5, flou=.9 * e)
    if BOUM <= t < BOUM + 2.2:   # il s'ouvre : étincelles et poussière de métal
        x = (t - BOUM) * .8; C = np.array([0, 0, .6]); P, V, u = jet(x, C, 2600, 2, 26, 1.5, 4, (0, 0, .5)); f = np.clip(1 - x / (.35 + 1.3 * u), 0, 1); img = grains(img, z, cam, P, V, .017, np.stack([34 * f ** .6, 16 * f ** 1.3, 5 * f ** 2.2], 1), alpha=(f > 0) * 1.1, dt=1 / 40, pas=46, flou=.45 * e)
        P, V, u = jet(x, C, 60000, 1, 15, 2.4, 5, (0, 0, .2), gr=1.); img = grains(img, z, cam, P, V, .07, np.array([.34, .28, .24]) * (.5 + u[:, None]), alpha=.10 * math.exp(-x * 1.7), flou=4.5 * e)
    for j in range(8):
        F = explosion(t, j)
        if F is None: continue
        P, V, q, h_, C = F; f = np.clip(1 - q, 0, 1); ok = f > 0
        if not ok.any(): continue
        P, V, f = P[ok], V[ok], f[ok]; co = np.stack([26 * f ** .7, 11.5 * f ** 1.5, 3.4 * f ** 2.8], 1) + .02; x, y, d = cam.voit(C[None]); d = float(max(d[0], 1.5)); gr = cam.k / d
        img = grains(img, z, cam, P, V, .055 + .05 * (1 - f), co * .8, alpha=.30 * f ** .6, pas=5, flou=min(.045 * gr, 12 * e)); img = grains(img, z, cam, P[::2], V[::2], .034, co[::2] * 1.2, alpha=.34 * f[::2], pas=9, flou=2.6 * e)      # le corps de la flamme, puis ses langues
    return img, t, e, cam, z
def etalonne(img, e): return film(deborde(img, 1.1, .11, tuple(max(.6, q * e) for q in (3, 9, 28, 70))), .15, 1.28, 1.10, (.93, 1.0, 1.06), (1.04, 1.0, .95))
if __name__ == '__main__':
    src, des, im = sys.argv[1:4]; pathlib.Path(des).mkdir(parents=True, exist_ok=True); SU = Suite(src); a = [int(x) for x in im.split(',')] if '-' not in im else range(int(im.split('-')[0]), int(im.split('-')[1]) + 1)
    for i in a:
        f = pathlib.Path(des) / f'{i:04d}.png'
        if f.exists() or not any(SU.la(j) for j in (i, i - 1)): continue
        img, t, e, *_ = developpe(i); x = etalonne(img, e); x = tirage(x, i) if '--plein' in sys.argv else x; Image.fromarray((np.clip(x, 0, 1) * 255 + .5).astype(np.uint8)).save(f.with_suffix('.part.png'), compress_level=1); f.with_suffix('.part.png').rename(f)
