"""Le labo de Pompéi : l'air doré et bleu du lointain, la poussière dans le soleil, les fumées des fours, les hirondelles, et la lumière qui s'éteint à la fin. python pompei_labo.py <dossier exr> <dossier png> <images> [--plein]"""
import sys, os, pathlib; sys.path.insert(0, str(pathlib.Path(__file__).parent))
import labo; from labo import *
import courbes; from courbes import *
M = {k: getattr(courbes, k) for k in dir(courbes) if not k.startswith('_')}; M.update(np=np, math=math); s_ = pathlib.Path(__file__).with_name('pompei.py').read_text(); exec(s_[s_.index('DUREE ='):s_.index('# ----')], M); vue, FIN = M['vue'], M['FIN']; IPS = 24; SU = None; SOL = np.array([-150, -28, 66.]); SOL /= np.linalg.norm(SOL)
FOURS = [(-38, 40), (44, 86), (-52, 128), (61, 170), (-83, 210), (95, 250), (-30, 262), (130, 330), (-140, 300), (18, 330), (72, 30)]
EX = 13.30
def eruption(img, z, cam, t, e):
    """« demain » : la colonne de cendre monte d'un coup. Des bulles de fumée, chacune faite de bulles plus petites, éclairées d'un côté, dessinées du fond vers l'avant"""
    u = t - EX
    if u <= 0: return img
    r = np.random.default_rng(79); n = 330; h = np.sort(r.random(n)) ** .85; haut = 7600 * (1 - math.exp(-u * 1.5)); H = h * haut; w = 260 + 950 * h ** 1.5 * min(1, u) + 2600 * np.clip(h - .66, 0, 1) ** 1.1 * doux((u - .25) / 1.2); a = r.uniform(0, 2 * math.pi, n) + u * (.5 + .6 * r.random(n)); q = np.sqrt(r.random(n)); C = np.stack([300 + np.cos(a) * q * w + H * .10, 8800 + np.sin(a) * q * w, 930 + H], 1); Rb = (170 + 560 * h ** 1.1 + 420 * np.clip(h - .6, 0, 1)) * (.8 + .5 * r.random(n)) * (.55 + .45 * min(1, u / .8)); ordre = np.argsort(-np.linalg.norm(C - cam.o, axis=1)); m, k = 24, 150
    g = r.normal(0, 1, (k, 3)); g /= np.linalg.norm(g, axis=1, keepdims=True); pet = r.normal(0, 1, (n, m, 3)); pet /= np.linalg.norm(pet, axis=2, keepdims=True); S_ = np.array([-.80, -.30, .52])
    # chaque paquet de bulles est dessiné deux fois : un fond plein et flou, qui bouche les trous, puis le détail par-dessus
    for L in np.array_split(ordre, 20):
        c1 = C[L][:, None] + pet[L] * Rb[L][:, None, None] * .80; rr = Rb[L][:, None] * .46; P = c1[:, :, None] + g[None, None] * rr[:, :, None, None]; N = .62 * g[None, None] + .55 * pet[L][:, :, None]; vu = P - cam.o; vu /= np.linalg.norm(vu, axis=-1, keepdims=True); ok = (np.broadcast_to(g, P.shape) * vu).sum(-1) < .15; l_ = np.clip((N * S_).sum(-1), -.2, 1); hh = np.broadcast_to(np.clip((P[..., 2] - 930) / 9000, 0, 1), l_.shape); co = (np.array([.050, .046, .050]) + np.array([.50, .38, .27]) * np.clip(l_, 0, 1)[..., None] ** 1.2 * (.45 + .55 * hh[..., None]) + np.array([.050, .060, .080]) * np.clip(N[..., 2:] * .5 + .5, 0, 1)); br = np.exp(-np.maximum(P[..., 2] - 930, 0) / 420)[..., None] * np.clip(1 - l_, 0, 1)[..., None]; co = co + br * np.array([1.7, .36, .05]) * (.75 + .25 * math.sin(t * 31)); r_ = np.broadcast_to(rr[:, :, None], l_.shape)[ok]; P, co, V0 = P[ok], co[ok], np.zeros((int(ok.sum()), 3))
        img = grains(img, z, cam, P, V0, r_ * .36, co * .86, alpha=1.3, pas=1, flou=5.5 * e); img = grains(img, z, cam, P, V0, r_ * .20, co, alpha=.9, pas=1, flou=1.9 * e)
    return img
def developpe(i):
    t = i / IPS; img, z = SU(i); h, l = z.shape; e = h / 1280; o, v, fo, ro = vue(t); cam = Cam(o, v, fo, l, h, ro); R = cam.rayons(); R /= np.linalg.norm(R, axis=-1, keepdims=True); k = np.clip(R @ SOL * .5 + .5, 0, 1)[..., None]; ciel = (z > 3e4)[..., None]; zz = np.minimum(z, 1.2e4)
    c = np.array([.40, .47, .56]) * (1 - k) + np.array([.98, .74, .48]) * k; q = (1 - np.exp(-zz / 24000)) * (1 - ciel[..., 0]) + ciel[..., 0] * np.clip(.80 - np.maximum(R[..., 2], 0) * 3.0, 0, 1); img = img * (1 - q[..., None]) + c * q[..., None]; q = np.clip(1 - np.exp(-zz / 420), 0, .15) * (1 - ciel[..., 0]); img = img * (1 - q[..., None]) + np.array([.95, .70, .44]) * q[..., None] * .8
    for j, (x, y) in enumerate(FOURS):   # les fumées des fours et des foyers
        r = np.random.default_rng(j); n = 1400; a = (r.random(n) + t * .055) % 1; H = a * 46; w = .5 + a ** .8 * 7; P = np.stack([x + H * .42 + r.normal(0, 1, n) * w * .55 + np.sin(H * .22 + t * .6 + j) * a * 3, y + H * .10 + r.normal(0, 1, n) * w * .55, 7 + H], 1); img = grains(img, z, cam, P, np.zeros_like(P), .5 + 1.6 * a, np.array([.66, .58, .52]), alpha=.030 * (1 - a) ** 1.2 * np.clip(a * 8, 0, 1), pas=1, flou=5 * e)
    r = np.random.default_rng(3); n = 2600; L = 18.; B = r.random((n, 3)) * L; P = (B + np.array([.35 * t, .1 * t, .05 * t]) + .25 * np.sin(t * .8 + B * 2) - o + L / 2) % L - L / 2 + o; P = P[P[:, 2] > .05]; img = grains(img, z, cam, P, np.zeros_like(P), .006, np.array([1.5, 1.15, .75]), alpha=.05 * (1 - doux((t - 5) / 2) * .8), flou=.9 * e)
    f = doux((t - 4.2) / .9)
    for j in range(34):   # les hirondelles passent devant la caméra quand on sort des toits
        w = np.random.default_rng(80 + j); u = t - 4.2; c0 = np.array([w.uniform(-26, 26), 30 + w.uniform(0, 60), w.uniform(12, 30)]); ve = np.array([w.uniform(-9, 9), w.uniform(3, 13), w.uniform(1, 3.4)]); tu = np.array([math.sin(u * w.uniform(1, 2.2) + j), math.cos(u * w.uniform(1, 2.2) + j), .3 * math.sin(u * 2 + j)]) * w.uniform(2, 5); p = c0 + ve * u + tu; d = ve / np.linalg.norm(ve); y = np.cross(d, [0, 0, 1.]); y /= np.linalg.norm(y); b = math.sin(t * w.uniform(20, 27) + j) * .6; g = np.linspace(-1, 1, 13)[:, None]; A = np.concatenate([p + y * g * .19 + np.array([0, 0, 1.]) * np.abs(g) * b * .12 - d * .10 * np.abs(g) ** 1.5, p + d * np.linspace(-.12, .09, 7)[:, None]]); img = grains(img, z, cam, A, np.tile(ve, (len(A), 1)), .03, np.array([.05, .045, .05]), alpha=.9, flou=.4 * e)
    img = eruption(img, z, cam, t, e); q = doux((t - EX) / 1.2)
    if q > 0: img = img * (1 - q * np.array([.46, .48, .42])); n = 4200; L = 26.; B = np.random.default_rng(6).random((n, 3)) * L; P = (B + np.array([.5 * t, .2 * t, -1.3 * t]) + .3 * np.sin(t + B * 3) - o + L / 2) % L - L / 2 + o; img = grains(img, z, cam, P, np.tile([.5, .2, -1.3], (n, 1)), .014, np.array([.055, .050, .052]), alpha=.75 * q, flou=.7 * e)
    return img, t, e, cam, z
def etalonne(img, e): return film(deborde(img, 1.0, .14, tuple(max(.6, q * e) for q in (3, 9, 28, 80))), .12, 1.30, 1.16, (.95, 1.0, 1.06), (1.05, 1.0, .93))
if __name__ == '__main__':
    src, des, im = sys.argv[1:4]; pathlib.Path(des).mkdir(parents=True, exist_ok=True); SU = Suite(src); a = [int(x) for x in im.split(',')] if '-' not in im else range(int(im.split('-')[0]), int(im.split('-')[1]) + 1)
    for i in a:
        f = pathlib.Path(des) / f'{i:04d}.png'
        if f.exists() or not any(SU.la(j) for j in (i, i - 1)): continue
        img, t, e, *_ = developpe(i); x = etalonne(img, e); x = tirage(x, i) if '--plein' in sys.argv else x; Image.fromarray((np.clip(x, 0, 1) * 255 + .5).astype(np.uint8)).save(f.with_suffix('.part.png'), compress_level=1); f.with_suffix('.part.png').rename(f)
