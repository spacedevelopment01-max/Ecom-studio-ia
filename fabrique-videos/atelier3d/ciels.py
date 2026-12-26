"""les vrais ciels de Clap (Poly Haven, CC0) : une vue droite, tirée d'une photo à 360°. python ciels.py apercu <noms…> ; python ciels.py tout"""
import os, sys, pathlib, json, urllib.request
os.environ['OPENCV_IO_ENABLE_OPENEXR'] = '1'
import numpy as np, bpy
from PIL import Image
SP = pathlib.Path(os.environ['ATELIER']); D = SP / 'ciels'; D.mkdir(exist_ok=True); S = pathlib.Path(__file__).resolve().parents[1] / 'kit/moteur/public/objets'
def hdri(nom, res='2k'):
    f = D / f'{nom}_{res}.npy'
    if not f.exists():
        h = D / f'{nom}_{res}.hdr'
        if not h.exists(): r = urllib.request.Request(f'https://dl.polyhaven.org/file/ph-assets/HDRIs/hdr/{res}/{nom}_{res}.hdr', headers={'User-Agent': 'atelier-3d'}); h.write_bytes(urllib.request.urlopen(r, timeout=90).read())
        im = bpy.data.images.load(str(h)); im.colorspace_settings.name = 'Non-Color'; l, q = im.size; a = np.empty(l * q * im.channels, np.float32); im.pixels.foreach_get(a); a = a.reshape(q, l, im.channels)[::-1, :, :3]; np.save(f, a.astype(np.float32)); h.unlink()
    return np.load(f)
def photo(nom, l=8192):
    """la même photo, en très grand (déjà éclaircie)"""
    f = D / f'{nom}.jpg'
    if not f.exists(): r = urllib.request.Request(f'https://dl.polyhaven.org/file/ph-assets/HDRIs/extra/Tonemapped%20JPG/{nom}.jpg', headers={'User-Agent': 'atelier-3d'}); f.write_bytes(urllib.request.urlopen(r, timeout=200).read())
    Image.MAX_IMAGE_PIXELS = None; im = Image.open(f).convert('RGB'); im = im.resize((l, l // 2), Image.LANCZOS) if im.width != l else im; return np.asarray(im, np.float32) / 255
# nom : (photo, azimut, hauteur du regard, ouverture, largeur, hauteur, gris)
VUES = {'nuit-lune': ('kloppenheim_07_puresky', 20, 27, 56, 1180, 1400, True), 'nuit-orage': ('overcast_soil_puresky', 92, 27, 56, 1180, 1400, True), 'nuit-voile': ('kloofendal_overcast_puresky', 128, 27, 56, 1180, 1400, True), 
        'jour': ('kloofendal_48d_partly_cloudy_puresky', 250, 36, 74, 1180, 2080, False), 'aube': ('kloppenheim_06_puresky', 12, 44, 74, 1180, 2080, False), 'soir': ('belfast_sunset_puresky', 20, 39, 72, 1180, 2080, False)}
def vue(A, az, el, fov, L, H, roule=0):
    """az, el : le centre de la vue en degrés (el = au-dessus de l'horizon) ; fov : hauteur de la vue"""
    h, l = A.shape[:2]; t = np.tan(np.radians(fov / 2)); y, x = np.mgrid[0:H, 0:L].astype(np.float32); X = (x + .5 - L / 2) / (H / 2) * t; Y = -(y + .5 - H / 2) / (H / 2) * t; r = np.radians(roule); X, Y = X * np.cos(r) - Y * np.sin(r), X * np.sin(r) + Y * np.cos(r); n = np.sqrt(X * X + Y * Y + 1); X /= n; Y /= n; Z = 1 / n
    d = np.radians(el); Y2 = Y * np.cos(d) + Z * np.sin(d); Z2 = -Y * np.sin(d) + Z * np.cos(d); la = np.arcsin(np.clip(Y2, -1, 1)); lo = np.arctan2(X, Z2)
    u = ((0.5 + az / 360 + lo / (2 * np.pi)) % 1) * l - .5; v = (0.5 - la / np.pi) * h - .5; x0 = np.floor(u).astype(int); y0 = np.clip(np.floor(v).astype(int), 0, h - 2); fx = (u - x0)[..., None]; fy = (v - y0)[..., None]; x1 = (x0 + 1) % l; x0 = x0 % l
    return (A[y0, x0] * (1 - fx) + A[y0, x1] * fx) * (1 - fy) + (A[y0 + 1, x0] * (1 - fx) + A[y0 + 1, x1] * fx) * fy
def ton(c, expo, g=2.2, sat=1.0, tete=1.0):
    c = c * expo; k = c.max(-1, keepdims=True); c = c / np.maximum(k, 1e-6) * (k * (1 + k / (tete * tete * 4)) / (1 + k)); m = c.mean(-1, keepdims=True); c = m + (c - m) * sat; return np.clip(c, 0, 1) ** (1 / g)
if __name__ == '__main__':
    if sys.argv[1] in ('tout', 'brume'):   # une nappe de brume qui se répète sans couture en largeur (en gris : 255 = l'épais)
        L, H = 1400, 420; r = np.random.default_rng(12); n = np.fft.rfft2(r.normal(size=(H * 2, L))); ky = np.fft.fftfreq(H * 2)[:, None] * H * 2; kx = np.fft.rfftfreq(L)[None] * L; k = np.sqrt((kx * 1.0) ** 2 + (ky * .42) ** 2); k[0, 0] = 1e9; f = np.fft.irfft2(n * k ** -1.72 * np.exp(-(k / 170) ** 2), s=(H * 2, L))[:H]; f = (f - f.mean()) / f.std(); y = np.linspace(0, 1, H)[:, None]; e = np.sin(np.pi * np.clip(y, 0, 1)) ** 1.1; g = np.clip((f * .30 + .52) * e, 0, 1) ** 1.25; Image.fromarray((g * 255).round().astype(np.uint8)).save(S / 'brume.webp', quality=70, method=6); print('brume', (S / 'brume.webp').stat().st_size)
    if sys.argv[1] == 'tout':
        A = {}
        for n, (f, az, el, fov, L, H, gris) in VUES.items():
            if len(sys.argv) > 2 and n not in sys.argv[2:]: continue
            if f not in A: A = {f: photo(f)}
            c = vue(A[f], az, el, fov, L, H)
            if gris: g = c @ np.array([.3, .59, .11], np.float32); a, b = np.percentile(g, (.5, 99.7)); g = np.clip((g - a) / (b - a), 0, 1); im = Image.fromarray((g * 255).round().astype(np.uint8)); im.save(S / f'ciel-{n}.webp', quality=76, method=6)
            else: im = Image.fromarray((np.clip(c, 0, 1) * 255).round().astype(np.uint8)); im.save(S / f'ciel-{n}.webp', quality=80, method=6)
            im.convert('RGB').resize((L // 3, H // 3)).save(D / f'v-{n}.png'); print(n, (S / f'ciel-{n}.webp').stat().st_size, flush=True)
    if sys.argv[1] == 'apercu':
        T = []
        for n in sys.argv[2:]:
            A = hdri(n, '1k')
            for az in (0, 90, 180, 270): c = vue(A, az, 24, 62, 180, 300); e = 0.55 / max(1e-4, float(np.median(c.max(-1)))); T.append((ton(c, e) * 255).astype(np.uint8))
        W = 8; R = [np.concatenate((T[i:i + W] + [np.zeros_like(T[0])] * W)[:W], 1) for i in range(0, len(T), W)]; Image.fromarray(np.concatenate(R, 0)).save(SP / 'ciels' / 'apercu.jpg', quality=88); print(len(T))
