"""Une photo du ciel et ses altitudes deviennent une carte en relief, comme une grande maquette (depuis 3.34) : le soleil vient du haut à gauche,
les vallées se creusent, les montagnes se soulèvent vers le haut de l'image (on regarde depuis le sud), la mer a ses vrais fonds.
Tout se calcule sur l'ordinateur, gratuitement. Sert à outils/carte.py ; la carte du monde de Clap est faite avec les mêmes réglages."""
import numpy as np

TOUR = 40075016.7


def boite(a, r):
    """la moyenne sur un carré de 2r + 1 points"""
    r = int(r)
    if r < 1:
        return a
    for axe in (0, 1):
        n, p = a.shape[axe], [(0, 0), (0, 0)]
        p[axe] = (r + 1, r)
        c = np.cumsum(np.pad(a, p, 'edge'), axis=axe, dtype=np.float64)
        haut, bas = (c[2 * r + 1:2 * r + 1 + n], c[:n]) if axe == 0 else (c[:, 2 * r + 1:2 * r + 1 + n], c[:, :n])
        a = ((haut - bas) / (2 * r + 1)).astype(np.float32)
    return a


def flou(a, r):
    return boite(boite(a, r), r)


def ombrage(z, metre):
    """la lumière du soleil sur un terrain ; 1 = tout plat ; `metre` = la taille d'un point, en mètres"""
    gy, gx = np.gradient(z)
    gx, gy = gx / metre, gy / metre
    n = 1 / np.sqrt(gx * gx + gy * gy + 1)
    a, b, c = -.505, -.565, .652
    return (np.clip((-gx * a - gy * b + c) * n, 0, 1) / c).astype(np.float32)


def soulever(z, k):
    """combien de lignes plus bas se trouve ce qu'on voit en chaque point quand les montagnes montent de k points par mètre"""
    h = np.clip(z, 0, None) * k
    quoi = np.zeros(z.shape, np.int16)
    for d in range(1, int(np.ceil(h.max())) + 1):
        quoi[:-d][h[d:] >= d] = d
    return quoi


MERS = [(0, 0x63cbdf), (25, 0x46b7da), (120, 0x2f99d0), (300, 0x257fc3), (1500, 0x1e68af), (3500, 0x195499), (5500, 0x144282), (8000, 0x0c2b5e), (11000, 0x071c42)]
JOUR = ([0, .05, .10, .16, .24, .35, .52, .76, 1], [.07, .19, .285, .37, .455, .55, .665, .79, .905])


def terre(photo):
    """les couleurs du sol, éclaircies : les forêts reprennent leur vert, le sable et la neige ne brûlent plus"""
    lum = photo @ np.array([.30, .59, .11], np.float32)
    T = photo * (np.interp(lum, *JOUR).astype(np.float32) / np.maximum(lum, .004))[..., None]
    vert = np.clip((T[..., 1] - T[..., 0]) * 9, 0, 1)[..., None]
    T = T * (1 + vert * np.array([.10, .035, -.20], np.float32))
    m = T.mean(-1, keepdims=True)
    T = m + (T - m) * 1.10
    sable = np.clip((lum - .55) / .3, 0, 1) * np.clip((T[..., 0] - T[..., 2] - .12) / .2, 0, 1)
    return np.clip(T + (np.array([.90, .77, .58], np.float32) - T) * (.6 * sable)[..., None], 0, 1), lum


def eau(photo, lum, z, fond=-9.0):
    """où est l'eau : là où la photo est bleue et basse, et partout où le sol passe sous `fond` mètres (la mer, même trouble ou sableuse)"""
    r, v, b = photo[..., 0], photo[..., 1], photo[..., 2]
    e = np.clip((b - r * 1.25 - .03) / .05, 0, 1) * np.clip((b - v + .055) / .03, 0, 1) * np.clip((.42 - lum) / .08, 0, 1) * (z < 30)
    return boite(np.maximum(e, np.clip((fond - z) / (.6 + .4 * abs(fond)), 0, 1)).astype(np.float32), 1)


def relief(photo, z, metre, lat, pas=1.0, fond=-9.0, reste=None, leve=1.0):
    """photo (h × l × 3, de 0 à 1), z (mètres), metre (mètres par point à l'équateur), lat (degrés, une par ligne) ; `pas` = la grosseur du
    grain des altitudes, en points. Rend la carte en relief, et l'ombrage seul (0,5 = plat) qui sert aux pays colorés."""
    h, l = z.shape
    m = (metre * np.cos(np.radians(lat))).astype(np.float32)[:, None]
    e = 30 * (metre / 4892) ** .62
    T, lum = terre(photo)
    mer = eau(photo, lum, z, fond)
    zt = np.where(z > 0, z, z * .55).astype(np.float32)
    g = max(1, round(3 * (4892 / metre) ** .35))
    o = .6 * ombrage(flou(zt, round(pas / 2)) * e, m) + .4 * ombrage(flou(zt, g * max(1, round(pas))) * e * 1.4, m)
    creux = np.clip((zt - flou(zt, 5 * g)) / (900 * (metre / 4892) ** .5), -1, 1)
    clair = np.clip((lum - .55) / .4, 0, 1)
    F = np.clip((1 + (np.clip(o, 0, 1.7) - 1) * (.95 - .3 * clair)) * (1 + .15 * creux), .36, 1.5)
    p = np.clip(-z, 0, None)
    M = np.stack([np.interp(p, [a for a, _ in MERS], [((c >> d) & 255) / 255 for _, c in MERS]) for d in (16, 8, 0)], -1).astype(np.float32)
    G = np.clip(1 + (o - 1) * .72, .5, 1.4)
    def eclaire(c, f, k):
        f = f[..., None]
        return np.where(f > 1, 1 - (1 - c) * (1 - (f - 1) * k), c * f)
    s = mer[..., None]
    C = eclaire(T, F, .85) * (1 - s) + eclaire(M, G, .6) * s
    y = np.arange(h)[:, None]
    # tout en bas de la carte, il n'y a plus rien à soulever : les montagnes s'y tassent, au lieu de s'étirer en rayures
    bout = 1 if reste is None else np.clip((h + reste - y) / (2 * leve), 0, 1)
    q = np.clip(y + (soulever(np.where(mer > .5, 0, z), .00175 * (4892 / metre) ** .8) * bout).astype(np.int64), 0, h - 1)
    x = np.arange(l)[None]
    return np.clip(C[q, x], 0, 1), np.clip(F[q, x] / 2, 0, 1), mer[q, x]


def mer(photo, claire, alt, fond=-9.0):
    """de tout près : la photo garde son sol, mais la mer, trouble, blanche de vagues ou faite de morceaux, est repeinte à sa profondeur, comme
    sur les cartes de loin. `photo` : l'image brute, `claire` : la même, éclaircie, celle qu'on garde ; `alt` : ses altitudes, bien moins fines"""
    from PIL import Image
    if float(alt.min()) > min(fond, -2):
        return claire
    l, h = photo.size
    petit = (max(1, l // 4), max(1, h // 4))
    p = np.asarray(photo.resize(petit, Image.BOX), np.float32) / 255
    z = np.asarray(Image.fromarray(alt.astype(np.float32)).resize(petit, Image.BICUBIC), np.float32)
    e = boite(eau(p, p @ np.array([.30, .59, .11], np.float32), z, fond) * np.clip((4 - z) / 3, 0, 1), 1)
    f = flou(np.clip(-z, 0, None), 3)
    M = np.stack([np.interp(f, [a for a, _ in MERS], [((c >> d) & 255) for _, c in MERS]) for d in (16, 8, 0)], -1)
    grand = lambda a: Image.fromarray(np.clip(a, 0, 255).astype(np.uint8)).resize((l, h), Image.BICUBIC)
    return Image.composite(grand(M), claire, grand(e * 255))


def carte(photo, alt, metre, y0, y1, ouvriers=2, fond=-9.0):
    """`photo` : une image en Mercator, de la ligne y0 à la ligne y1 du monde (de 0 à 1) ; `alt` : ses altitudes, aussi fines ou moins (mètres) ;
    `metre` : la taille d'un point à l'équateur. Rend (la carte en relief, son ombrage deux fois plus petit). Par morceaux : peu de mémoire."""
    import concurrent.futures as cf
    from PIL import Image
    l, h = photo.size
    pas = l / alt.shape[1]
    g = max(1, round(3 * (4892 / metre) ** .35))
    leve = max(1.0, float(alt.max()) * .00175 * (4892 / metre) ** .8)
    m = int(10 * g + np.ceil(leve) + 10)
    A, C, O = Image.fromarray(alt.astype(np.float32)), Image.new('RGB', (l, h)), Image.new('L', (l, h))

    def morceau(c):
        x, y = c
        a, b, d, e = max(0, x - m), max(0, y - m), min(l, x + 1024 + m), min(h, y + 1024 + m)
        p = np.asarray(photo.crop((a, b, d, e)), np.float32) / 255
        z = np.asarray(A.transform((d - a, e - b), Image.EXTENT, (a / pas, b / pas, d / pas, e / pas), Image.BICUBIC), np.float32)
        n = y0 + (y1 - y0) * (np.arange(b, e) + .5) / h
        R, F, _ = relief(p, z, metre, np.degrees(np.arctan(np.sinh(np.pi * (1 - 2 * n)))), pas, fond, h - e, leve)
        k = np.s_[y - b:min(e, y + 1024) - b, x - a:min(d, x + 1024) - a]
        return c, Image.fromarray((R[k] * 255 + .5).astype(np.uint8)), Image.fromarray((F[k] * 255 + .5).astype(np.uint8))

    with cf.ThreadPoolExecutor(ouvriers) as ex:
        for c, r, f in ex.map(morceau, [(x, y) for y in range(0, h, 1024) for x in range(0, l, 1024)]):
            C.paste(r, c)
            O.paste(f, c)
    return C, O.resize((max(1, l // 2), max(1, h // 2)), Image.BOX)
