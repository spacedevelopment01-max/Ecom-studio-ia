# La fumée et la poussière des combats : deux vraies simulations de fluide, calculées ici une fois pour toutes, puis rangées en planches d'images.
# python fumees.py <sortie.png>   haut de l'image : lumière venue de droite, de gauche, du dessus (R, V, B) ; bas : épaisseur. 8 × 4 cases par planche, deux planches côte à côte.
import sys, numpy as np; from numba import njit, prange; from PIL import Image
N = 104; K = 32; C = 256
@njit(parallel=True, fastmath=True, cache=False)
def advecte(q, u, v, w, dt, r):
    n = q.shape[0]
    for i in prange(1, n - 1):
        for j in range(1, n - 1):
            for k in range(1, n - 1):
                x = min(max(i - dt * u[i, j, k], .5), n - 1.5); y = min(max(j - dt * v[i, j, k], .5), n - 1.5); z = min(max(k - dt * w[i, j, k], .5), n - 1.5); a = int(x); b = int(y); c = int(z); fx = x - a; fy = y - b; fz = z - c
                r[i, j, k] = (((q[a, b, c] * (1 - fx) + q[a + 1, b, c] * fx) * (1 - fy) + (q[a, b + 1, c] * (1 - fx) + q[a + 1, b + 1, c] * fx) * fy) * (1 - fz) + ((q[a, b, c + 1] * (1 - fx) + q[a + 1, b, c + 1] * fx) * (1 - fy) + (q[a, b + 1, c + 1] * (1 - fx) + q[a + 1, b + 1, c + 1] * fx) * fy) * fz)
@njit(parallel=True, fastmath=True)
def projette(u, v, w, p, d, it):
    n = u.shape[0]
    for i in prange(1, n - 1):
        for j in range(1, n - 1):
            for k in range(1, n - 1): d[i, j, k] = .5 * (u[i + 1, j, k] - u[i - 1, j, k] + v[i, j + 1, k] - v[i, j - 1, k] + w[i, j, k + 1] - w[i, j, k - 1])
    for _ in range(it):
        for c in range(2):
            for i in prange(1, n - 1):
                for j in range(1, n - 1):
                    for k in range(1 + (i + j + c) % 2, n - 1, 2): p[i, j, k] += 1.7 * ((p[i + 1, j, k] + p[i - 1, j, k] + p[i, j + 1, k] + p[i, j - 1, k] + p[i, j, k + 1] + p[i, j, k - 1] - d[i, j, k]) / 6 - p[i, j, k])
    for i in prange(1, n - 1):
        for j in range(1, n - 1):
            for k in range(1, n - 1): u[i, j, k] -= .5 * (p[i + 1, j, k] - p[i - 1, j, k]); v[i, j, k] -= .5 * (p[i, j + 1, k] - p[i, j - 1, k]); w[i, j, k] -= .5 * (p[i, j, k + 1] - p[i, j, k - 1])
def tourbillon(u, v, w, e):
    g = lambda a, x: np.gradient(a, axis=x); a, b, c = g(w, 1) - g(v, 2), g(u, 2) - g(w, 0), g(v, 0) - g(u, 1); m = np.sqrt(a * a + b * b + c * c); x, y, z = g(m, 0), g(m, 1), g(m, 2); l = np.sqrt(x * x + y * y + z * z) + 1e-5; x, y, z = x / l, y / l, z / l; u += e * (y * c - z * b); v += e * (z * a - x * c); w += e * (x * b - y * a)
def bruit3(gr, n, s):
    r = np.random.default_rng(gr); t = np.zeros((n, n, n), np.float32); amp = 1.
    for k in (4, 8, 16, 32):
        g = r.standard_normal((k + 3,) * 3).astype(np.float32); x = np.linspace(0, k, n, endpoint=False); i = x.astype(int); f = x - i; f = f * f * (3 - 2 * f)
        for ax in range(3): g = np.moveaxis(g, ax, 0); sh = (n,) + (1,) * (g.ndim - 1); g = np.moveaxis(g[i] * (1 - f.reshape(sh)) + g[i + 1] * f.reshape(sh), 0, ax)
        t += amp * g; amp *= s
    return t
def simule(gr, elan, monte, pas_total, tourb, aplat):
    ax = (np.arange(N) - N / 2 + .5) / (N / 2); X, Y, Z = np.meshgrid(ax, ax, ax, indexing='ij'); b = np.clip(bruit3(gr, N, .7), -1.3, 1.3); R = np.sqrt(X * X + ((Y + .25) / aplat) ** 2 + Z * Z); d = np.clip(1 - R / (.27 + .12 * b), 0, 1).astype(np.float32); d = np.clip(d * 3, 0, 1); q = [x.astype(np.float32).copy() for x in (X, Y + .25, Z)]; l = np.maximum(R, .05); nb = [bruit3(gr + 10 + i, N, .8) for i in range(3)]
    u, v, w = [(elan * q[i] / l * np.exp(-(R / .36) ** 2) + elan * .22 * nb[i] * np.exp(-(R / .4) ** 2)).astype(np.float32) for i in range(3)]; t = np.zeros_like(u); p = np.zeros_like(u); dv = np.zeros_like(u); im = []; suite = np.unique(np.round(np.linspace(0, 1, K) ** 1.25 * (pas_total - 1)).astype(int)) if False else np.round(np.linspace(0, 1, K) ** 1.3 * (pas_total - 1)).astype(int)
    for s in range(pas_total):
        if s: 
            v += monte * d; tourbillon(u, v, w, tourb); projette(u, v, w, p, dv, 14); A = [np.zeros_like(u) for _ in range(3)]
            for a, c in zip((u, v, w), A): advecte(a, u, v, w, 1., c)
            u, v, w = A; t[:] = 0; advecte(d, u, v, w, 1., t); d, t = t.copy(), t; u *= .975; v *= .975; w *= .975; d *= .9965
        for _ in range(int((suite == s).sum())): im.append(image(d, s / pas_total))
    return im
def image(d, a):
    k = .30; D = d * (1 - .25 * a); o = lambda c: np.exp(-k * .55 * c); pr = np.cumsum(D[::-1], 0)[::-1]; ga = np.cumsum(D, 0); ha = np.cumsum(D[:, ::-1], 1)[:, ::-1]; de = np.cumsum(D[:, :, ::-1], 2)[:, :, ::-1]; T = np.exp(-k * (de - D)); al = 1 - np.exp(-k * D); al_t = 1 - np.exp(-k * D.sum(2)); r = [(T * al * o(x)).sum(2) / np.maximum(al_t, 1e-3) for x in (pr, ga, ha)]
    b = np.clip(1.02 - np.maximum(abs(np.linspace(-1, 1, N))[:, None], abs(np.linspace(-1, 1, N))[None]), 0, .12) / .12; im = np.stack(r + [al_t * b], 2); return np.flip(im.transpose(1, 0, 2), 0)
def planche(im):
    P = np.zeros((C * 4, C * 8, 4), np.float32)
    for i, x in enumerate(im[:K]): P[i // 8 * C:(i // 8 + 1) * C, i % 8 * C:(i % 8 + 1) * C] = np.stack([np.asarray(Image.fromarray(x[:, :, c].astype(np.float32)).resize((C, C), Image.BICUBIC)) for c in range(4)], 2)
    return np.clip(P, 0, 1)
A = planche(simule(3, 7.5, .016, 84, .55, .85)); B = planche(simule(21, 3.4, .050, 96, .60, 1.)); H = np.concatenate([A, B], 1); print('moyennes', H[:, :, :3][H[:, :, 3] > .1].mean(0).round(2)); out = np.concatenate([H[:, :, :3], np.repeat(H[:, :, 3:], 3, 2)], 0); Image.fromarray((out * 255 + .5).astype(np.uint8)).save(sys.argv[1])
