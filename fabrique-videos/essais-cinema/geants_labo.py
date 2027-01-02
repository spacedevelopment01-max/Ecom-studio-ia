"""Le labo des géants : un mur de brouillard qui cache le paquebot puis s'écarte, la lanterne, l'humidité dans l'air, des mouettes. python geants_labo.py <dossier exr> <dossier png> <images> [--plein]"""
import sys, os, pathlib; sys.path.insert(0, str(pathlib.Path(__file__).parent))
import labo; from labo import *
from courbes import *

M = {}; src_ = pathlib.Path(__file__).with_name('geants.py').read_text(); a_ = src_.index('DUREE ='); b_ = src_.index('def ondule'); import courbes; M.update({k: getattr(courbes, k) for k in dir(courbes) if not k.startswith('_')}); M.update(np=np, math=math); exec(src_[a_:b_], M)
vue, T_NAVIRE, LOIN = M['vue'], M['T_NAVIRE'], M['LOIN']; IPS = 24; SU = None
def voile(t):
    """où commence le brouillard (en mètres, après le passant) et sur quelle longueur il mange l'image"""
    o = float(np.exp(LOIN(t))); r = doux((t - 8.0) / 2.6); return o + 9 + 12 * doux((t - 4.6) / 1.4) + 60 * r, 15 + 900 * r ** 2.2
def developpe(i):
    t = i / IPS; img, z = SU(i); h, l = z.shape; e = h / 1280; o, v, fo, ro = vue(t); cam = Cam(o, v, fo, l, h, ro); L_ = img.max(-1, keepdims=True); img = img * np.where(L_ > 1., (1 + .55 * np.log(np.maximum(L_, 1))) / np.maximum(L_, 1e-6), 1); R = cam.rayons(); s = np.array([190, -52, 44.]); s /= np.linalg.norm(s); k = np.clip(R @ s * .5 + .5, 0, 1)[..., None] ** 2.2
    d0, d1 = voile(t); zz = np.minimum(z, 9000.); q = 1 - np.exp(-np.maximum(zz - d0, 0) / d1); H = o[2] + R[..., 2] * zz; r = doux((t - 8.0) / 2.6); q = q * (1 - r * np.clip(H / 260, 0, 1) * .75); c = np.array([.115, .150, .190]) * (1 - k) + np.array([.62, .36, .21]) * k; c = c * (.72 + .5 * np.clip(R[..., 2:] * 1.6 + .25, 0, 1)); img = img * (1 - q[..., None]) + c * q[..., None]
    g = np.random.default_rng(4); n = 5000; L = 24.; B = g.random((n, 3)) * L; P = (B + np.array([-.9 * t, .2 * t, -.15 * t]) + .3 * np.sin(t * .7 + B * 2) - o + L / 2) % L - L / 2 + o; P = P[P[:, 2] > .02]; img = grains(img, z, cam, P, np.tile([-.9, .2, -.15], (len(P), 1)), .005, np.array([.55, .50, .46]), alpha=.35, flou=.9 * e)
    for j in range(26):   # les mouettes, près du paquebot
        w = np.random.default_rng(50 + j); a = w.uniform(0, 6.28) + t * w.uniform(.18, .32) * (1 if j % 3 else -1); ra = w.uniform(14, 46); c0 = np.array([w.uniform(-95, 20), w.uniform(40, 120), w.uniform(20, 66)]); p = c0 + ra * np.array([math.cos(a), math.sin(a), .12 * math.sin(a * 2)]); u = np.array([-math.sin(a), math.cos(a), 0]); y = np.cross(u, [0, 0, 1.]); b = math.sin(t * w.uniform(7, 9) + j) * .5 + .15; f = np.linspace(-1, 1, 15)[:, None]; A = p + y * f * .75 + np.array([0, 0, 1.]) * np.abs(f) ** 1.3 * b * .6 + u * (-.25 * np.abs(f)); qf = math.exp(-max(0., np.linalg.norm(p - o) - d0) / d1); img = grains(img, z, cam, A, np.zeros_like(A), .09, np.array([.85, .78, .72]), alpha=.95 * qf, flou=.5 * e)
    return img, t, e, cam, z
def etalonne(img, e): return film(deborde(img, 1.1, .16, tuple(max(.6, q * e) for q in (3, 9, 28, 80))), .62, 1.20, 1.16, (.94, 1.0, 1.07), (1.05, 1.0, .94))
if __name__ == '__main__':
    src, des, im = sys.argv[1:4]; pathlib.Path(des).mkdir(parents=True, exist_ok=True); SU = Suite(src); a = [int(x) for x in im.split(',')] if '-' not in im else range(int(im.split('-')[0]), int(im.split('-')[1]) + 1)
    for i in a:
        f = pathlib.Path(des) / f'{i:04d}.png'
        if f.exists() or not any(SU.la(j) for j in (i, i - 1)): continue
        img, t, e, *_ = developpe(i); x = etalonne(img, e); x = tirage(x, i) if '--plein' in sys.argv else x; Image.fromarray((np.clip(x, 0, 1) * 255 + .5).astype(np.uint8)).save(f.with_suffix('.part.png'), compress_level=1); f.with_suffix('.part.png').rename(f)
