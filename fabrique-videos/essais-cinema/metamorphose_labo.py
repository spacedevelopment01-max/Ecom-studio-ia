"""Le labo de la métamorphose : l'écran partagé du début, le voile gris qui devient une image de cinéma mot après mot, la brume sur l'eau, les flammes, les étincelles, les oiseaux. python metamorphose_labo.py <exr> <png> <images> [--plein]   (les images « tout est fini » sont dans <exr>-fini)"""
import sys, os, pathlib; sys.path.insert(0, str(pathlib.Path(__file__).parent))
import labo; from labo import *
import courbes; from courbes import *
M = {k: getattr(courbes, k) for k in dir(courbes) if not k.startswith('_')}; M.update(np=np, math=math); s_ = pathlib.Path(__file__).with_name('metamorphose.py').read_text(); exec(s_[s_.index('DUREE ='):s_.index('# ----')], M); vue, QUAND, torches, part = M['vue'], M['QUAND'], M['torches'], M['part']; IPS = 24; SU = SF = None; TOR = torches(); OUVRE = 1.95
def bruit(r, n): return r.normal(0, 1, n)
def scene(i, fini):
    t = i / IPS; img, z = (SF if fini else SU)(i); h, l = z.shape; e = h / 1280; o, v, fo, ro = vue(t); cam = Cam(o, v, fo, l, h, ro); te = 30. if fini else t; R = cam.rayons(); R /= np.linalg.norm(R, axis=-1, keepdims=True); ciel = z > 5e3; so, br, fe, ter = part(te, 'Soleil'), part(te, 'Brume', 1.1), part(te, 'Feu'), part(te, 'Terre')
    q = (1 - np.exp(-np.minimum(z, 6000) / 3800)) * (~ciel) * ter * .75; k = np.clip(R @ np.array([-.44, .88, .15]), 0, 1)[..., None] ** 3; c = (1 - so) * np.array([.34, .37, .41]) + so * (np.array([.30, .34, .46]) * (1 - k) + np.array([1.05, .56, .30]) * k); img = img * (1 - q[..., None]) + c * q[..., None]
    if br > 0:   # la brume : épaisse au ras de l'eau, en nappes qui glissent, dorée du côté du soleil
        zz = np.minimum(z, 2600); N = 30; s = (np.arange(N) + .5 + .5 * np.sin(np.arange(N) * 7.1)) / N; T = np.ones_like(z); A = np.zeros_like(img); pas = zz / N
        for u in s[np.argsort(s)]:
            d = zz * u; P = o + R * d[..., None]; H = P[..., 2]; n = .55 + .45 * np.sin(P[..., 0] * .031 + t * .35 + 1.7 * np.sin(P[..., 1] * .021 - t * .2)) * np.sin(P[..., 1] * .027 + .9 * np.sin(P[..., 0] * .017 + 2)) + .22 * np.sin(P[..., 0] * .09 + P[..., 1] * .07 + t * .5); D = np.clip(n, 0, 2) * np.exp(-np.maximum(H, 0) / 6.5) * .0105 + .0006 * np.exp(-np.maximum(H, 0) / 90); a = 1 - np.exp(-D * pas * br); A += (T * a)[..., None] * c * 1.05; T *= 1 - a
        img = img * T[..., None] + A
    if fe > 0:
        for j, (x, y, hh, g) in enumerate(TOR):   # les flammes
            r = np.random.default_rng(j); n = 260; a = (r.random(n) + t * (1.5 + r.random(n))) % 1; w = .42 * g * (1 - a) ** .7 * np.minimum(1, a * 5 + .35); P = np.stack([x + bruit(r, n) * w * .5 + np.sin(t * 9 + j + a * 5) * a * .35 * g, y + bruit(r, n) * w * .5, hh - .2 + a * 2.5 * g], 1); co = np.stack([np.full(n, 9.), 3.6 * (1 - a) + .8, 1.1 * (1 - a) ** 2], 1); img = grains(img, z, cam, P, np.tile([0, 0, 2.5], (n, 1)), .13 * g, co * fe, alpha=.55, flou=.6 * e)
        r = np.random.default_rng(7); n = 800; L = np.array(TOR)[r.integers(0, len(TOR), n)]; a = (r.random(n) + t * (.18 + .2 * r.random(n))) % 1; P = np.stack([L[:, 0] + bruit(r, n) * (.3 + a * 5) + np.sin(a * 9 + np.arange(n)) * .8, L[:, 1] + bruit(r, n) * (.3 + a * 5), L[:, 2] + a * 24], 1); img = grains(img, z, cam, P, np.tile([.8, 0, 7], (n, 1)), .02, np.array([7., 2.2, .4]) * ((1 - a) ** 1.5)[:, None], alpha=.9 * fe, flou=.5 * e)
    if te > QUAND['Ciel']:
        f = doux((te - QUAND['Ciel']) / .6)
        for j in range(26):   # des oiseaux tournent autour du donjon
            w = np.random.default_rng(300 + j); a = w.uniform(0, 6.28) + t * w.uniform(.22, .4); ra = w.uniform(16, 46); p = np.array([-4 + math.cos(a) * ra, 6 + math.sin(a) * ra, 58 + w.uniform(-12, 16) + 2 * math.sin(t + j)]); d = np.array([-math.sin(a), math.cos(a), 0]); y = np.array([math.cos(a), math.sin(a), 0]); b = math.sin(t * w.uniform(7, 10) + j) * .7; g = np.linspace(-1, 1, 15)[:, None]; A = np.concatenate([p + y * g * .95 + np.array([0, 0, 1.]) * np.abs(g) * b * .7 - d * .4 * np.abs(g) ** 1.5, p + d * np.linspace(-.55, .5, 7)[:, None]]); img = grains(img, z, cam, A, np.tile(d * 9, (len(A), 1)), .13, np.array([.03, .03, .04]), alpha=.85 * f, flou=.4 * e)
    return img, te, e
def etalonne(img, te, e):
    """au début, une image plate d'ordinateur ; à la fin, une image de film"""
    a = film(img, .12, 1.0, .9); k = .25 * part(te, 'Pierre') + .15 * part(te, 'Ciel') + .6 * part(te, 'Soleil')
    if k <= 0: return a
    b = film(deborde(img, 1.1, .10 + .05 * part(te, 'Feu'), tuple(max(.6, q * e) for q in (3, 9, 28, 80))), .25, 1.28, 1.16, (.93, 1.0, 1.10), (1.05, 1.0, .92)); return a * (1 - k) + b * k
def developpe(i):
    t = i / IPS; a = scene(i, False); x = etalonne(*a)
    if t < OUVRE + .6 and SF is not None and SF.la(i - i % 2):   # l'écran partagé : à gauche le bloc gris, à droite le résultat ; puis la barre file et tout redevient gris
        y = etalonne(*scene(i, True)); h, l = x.shape[:2]; b = l * (.5 + .035 * math.sin(t * 2.6) + .62 * doux((t - OUVRE) / .42) ** 1.5); X = np.arange(l)[None] + .5; m = np.clip(X - b, 0, 1)[..., None]; x = x * (1 - m) + y * m; tr = np.clip(1.6 * h / 1280 - np.abs(X - b) + .5, 0, 1)[..., None]; x = x * (1 - tr) + tr
    return x
if __name__ == '__main__':
    src, des, im = sys.argv[1:4]; pathlib.Path(des).mkdir(parents=True, exist_ok=True); SU = Suite(src); SF = Suite(src + '-fini') if pathlib.Path(src + '-fini').exists() else None; a = [int(x) for x in im.split(',')] if '-' not in im else range(int(im.split('-')[0]), int(im.split('-')[1]) + 1)
    for i in a:
        f = pathlib.Path(des) / f'{i:04d}.png'
        if f.exists() or not any(SU.la(j) for j in (i, i - 1)): continue
        x = developpe(i); x = tirage(x, i, .018, .2) if '--plein' in sys.argv else x; Image.fromarray((np.clip(x, 0, 1) * 255 + .5).astype(np.uint8)).save(f.with_suffix('.part.png'), compress_level=1); f.with_suffix('.part.png').rename(f)
