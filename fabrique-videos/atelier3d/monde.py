"""la carte du monde en relief (le style « carte ») : python3 monde.py   ($ATELIER/monde -> kit/moteur/public/objets/monde-*.webp)
Vraies hauteurs et vrais fonds marins : ETOPO1 (NOAA) et GMTED2010 (USGS), domaine public, par les « Terrain Tiles » d'AWS (tuiles « terrarium », niveau 5).
Vraies couleurs du sol : Natural Earth, « Cross Blended Hypso with Shaded Relief and Water », domaine public. Projection de Mercator, 8 192 points de tour.
Une vue d'ensemble (4 096 points), et des morceaux de 2 048 points pour les vues de près."""
import json, math, os, pathlib
import numpy as np
import cv2
from PIL import Image
Image.MAX_IMAGE_PIXELS = None
SP = pathlib.Path(os.environ.get('ATELIER', '/tmp/atelier3d')) / 'monde'; K = pathlib.Path(__file__).resolve().parent.parent / 'kit' / 'moteur'; S = K / 'public' / 'objets'
W, H0, H1 = 8192, 128, 128 + 3 * 2048   # de 84,8° nord à 69° sud


def hauteurs():
    f = SP / 'hauteurs.npy'
    if f.exists(): return np.load(f)
    a = np.zeros((W, W), np.float32)
    for x in range(32):
        for y in range(32):
            t = cv2.imread(str(SP / 'tuiles' / f'{x}-{y}.png'))[..., ::-1].astype(np.float32); a[y * 256:y * 256 + 256, x * 256:x * 256 + 256] = t[..., 0] * 256 + t[..., 1] + t[..., 2] / 256 - 32768
    a = a[H0:H1]
    for y in range(3, len(a) - 3):   # une ligne abîmée dans les données (tout un parallèle décalé) se refait avec ses voisines
        e = np.median(np.abs(a[y] - (a[y - 2] + a[y + 2]) / 2)[a[y] < -500]); v = np.median(np.abs(a[y - 2] - (a[y - 3] + a[y - 1]) / 2)[a[y] < -500])
        if e > 25 and e > 3.2 * v: print('ligne refaite', y, e, v); a[y] = (a[y - 2] + a[y + 2]) / 2
    np.save(f, a); return a


def terres():
    """les vraies terres (world-atlas, les mêmes contours que ceux que le moteur dessine), en masque adouci"""
    d = json.loads((K / 'node_modules' / 'world-atlas' / 'land-50m.json').read_text()); s, t = d['transform']['scale'], d['transform']['translate']; A = []
    for arc in d['arcs']:
        q = np.cumsum(np.array(arc, np.float64), 0); A.append(q * s + t)
    anneau = lambda ids: np.concatenate([(A[i] if i >= 0 else A[~i][::-1]) for i in ids]); m = np.zeros((H1 - H0, W), np.uint8); P = []
    def px(q): la = np.radians(np.clip(q[:, 1], -85, 85)); return np.stack([(q[:, 0] + 180) / 360 * W, (0.5 - np.log(np.tan(np.pi / 4 + la / 2)) / (2 * np.pi)) * W - H0], 1)
    for g in d['objects']['land']['geometries']:
        for poly in (g['arcs'] if g['type'] == 'MultiPolygon' else [g['arcs']]):
            for i, an in enumerate(poly):
                q = anneau(an).copy(); q[:, 0] = np.degrees(np.unwrap(np.radians(q[:, 0]))); tour = q[-1, 0] - q[0, 0]   # un contour qui passe la ligne de changement de date se déroule d'un seul tenant
                if abs(tour) > 180: q = np.concatenate([q, [[q[-1, 0], -89], [q[0, 0], -89]]])   # l'Antarctique fait le tour : il se ferme par le pôle
                for k in (-360, 0, 360): cv2.fillPoly(m, [np.round(px(q + [k, 0]) * 16).astype(np.int32)], 0 if i else 255, cv2.LINE_AA, 4)
    return m


def ombrage(z, force):
    """la lumière du nord-ouest sur le relief ; la pente se compte en vrais mètres (la carte de Mercator s'étire vers les pôles)"""
    la = np.arctan(np.sinh(np.pi * (1 - 2 * (np.arange(H0, H1) + 0.5) / W))); m = (40075016.0 * np.cos(la) / W)[:, None].astype(np.float32)
    gx = cv2.Sobel(z, cv2.CV_32F, 1, 0, ksize=3, scale=1 / 8) / m * force; gy = cv2.Sobel(z, cv2.CV_32F, 0, 1, ksize=3, scale=1 / 8) / m * force; n = 1 / np.sqrt(1 + gx * gx + gy * gy); L = np.array([-0.52, -0.52, 0.68]); return (-gx * L[0] - gy * L[1] + L[2]) * n / L[2]


def degrade(v, bornes, couleurs):
    c = np.array([[int(h[i:i + 2], 16) for i in (1, 3, 5)] for h in couleurs], np.float32); return np.stack([np.interp(v, bornes, c[:, k]).astype(np.float32) for k in range(3)], -1)


if __name__ == '__main__':
    z = hauteurs(); m = terres().astype(np.float32)[..., None] / 255; print('hauteurs', z.min(), z.max())
    src = np.asarray(Image.open(next((SP / 'hyp').glob('*.tif'))).convert('RGB').resize((W, W // 2), Image.LANCZOS)); la = np.arctan(np.sinh(np.pi * (1 - 2 * (np.arange(H0, H1) + 0.5) / W))); my = ((90 - np.degrees(la)) / 180 * (W // 2) - 0.5).astype(np.float32)
    sol = np.concatenate([cv2.remap(src, np.arange(x, x + 2048, dtype=np.float32)[None].repeat(H1 - H0, 0), my[:, None].repeat(2048, 1), cv2.INTER_CUBIC) for x in range(0, W, 2048)], 1).astype(np.float32)
    # la terre : ses vraies couleurs, un peu plus chaudes et plus franches, et le relief creusé par la lumière
    g = sol.mean(-1, keepdims=True); sol = np.clip(g + (sol - g) * 1.55, 0, 255); zt = cv2.GaussianBlur(np.maximum(z, 0), (0, 0), 0.7); o = 0.62 * ombrage(zt, 17) + 0.38 * ombrage(cv2.GaussianBlur(zt, (0, 0), 5), 26); o = np.clip(o, 0.30, 1.75)[..., None]
    sol = sol * np.array([1.05, 1.02, 0.86], np.float32) * (0.93 * o ** 0.95 + 0.02) + np.maximum(o - 1.18, 0) * 60; del g
    # la mer : claire sur les hauts-fonds, profonde au large, avec les vraies montagnes sous l'eau
    zm = np.minimum(z, 0); mer = degrade(-cv2.GaussianBlur(zm, (0, 0), 2), [0, 60, 200, 900, 2600, 4200, 5600, 8000], ['#8fd8d6', '#74cbd0', '#52b3c6', '#3494b5', '#24769f', '#1b5f8a', '#154d76', '#0d3558']); om = 0.6 * ombrage(cv2.GaussianBlur(zm, (0, 0), 1.0), 9) + 0.4 * ombrage(cv2.GaussianBlur(zm, (0, 0), 6), 16); mer *= np.clip(om, 0.45, 1.5)[..., None] ** 0.8
    im = np.clip(sol * m + mer * (1 - m), 0, 255).round().astype(np.uint8); im = Image.fromarray(im); T = 0
    for q in S.glob('monde-*.webp'): q.unlink()
    im.resize((4096, (H1 - H0) // 2), Image.LANCZOS).save(S / 'monde-tout.webp', quality=82, method=6)
    for x in range(4):
        for y in range(3): im.crop((x * 2048, y * 2048, x * 2048 + 2048, y * 2048 + 2048)).save(S / f'monde-{x}-{y}.webp', quality=76, method=6)
    im.resize((2048, (H1 - H0) // 4), Image.LANCZOS).save(SP / 'vue.jpg', quality=90); im.crop((3900, 2100, 5500, 3100)).save(SP / 'vue2.jpg', quality=90); print({q.name: q.stat().st_size // 1024 for q in sorted(S.glob('monde-*'))})
