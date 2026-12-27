"""La carte du monde en relief de Clap (style « De chaque pays ») : moteur/public/cartes/monde-relief.jpg (les couleurs) et monde-ombre.jpg (l'ombrage
seul, 0,5 = plat, pour poser les drapeaux sur le relief). Mercator, 4096 x 4096, faite deux fois plus grande puis réduite.
Photos : Sentinel-2 sans nuages 2016 d'EOX (CC BY 4.0) ; altitudes et fonds marins : Terrain Tiles (GMTED2010, SRTM, ETOPO1), sur AWS ; les barrières de
glace de l'Antarctique : Natural Earth (domaine public).
Usage : ATELIER=<dossier de travail> python3 terre_relief.py"""
import concurrent.futures as cf, json, os, pathlib, sys, time, urllib.request
import numpy as np
from PIL import Image, ImageDraw
KIT = pathlib.Path(__file__).resolve().parent.parent / 'kit'; sys.path.insert(0, str(KIT / 'outils'))
from relief import TOUR, flou, relief
D = pathlib.Path(os.environ.get('ATELIER', '.')) / 'monde'; Image.MAX_IMAGE_PIXELS = None
SRC = {'eox': 'https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless_3857/default/g/{z}/{y}/{x}.jpg', 'ter': 'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png'}
Z0, n = 5, 32; N = n * 256

def tuile(a):
    src, x, y = a; p = D / src / f'{Z0}_{y}_{x}'; p.parent.mkdir(parents=True, exist_ok=True)
    for i in range(6):
        if p.exists() and p.stat().st_size > 100: return p
        try: p.write_bytes(urllib.request.urlopen(urllib.request.Request(SRC[src].format(z=Z0, x=x, y=y), headers={'User-Agent': 'atelier-3d'}), timeout=40).read())
        except Exception: time.sleep(1 + 2 * i)
    raise SystemExit(f'tuile introuvable : {a}')

def glaces():
    p = D / 'glaces.json'
    if not p.exists(): p.write_bytes(urllib.request.urlopen(urllib.request.Request('https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_50m_antarctic_ice_shelves_polys.geojson', headers={'User-Agent': 'atelier-3d'}), timeout=60).read())
    return json.loads(p.read_text(encoding='utf-8'))['features']

def lire():
    if (D / 'z5.npy').exists(): return np.load(D / 'z5.npy'), np.asarray(Image.open(D / 'eox5.png').convert('RGB'), np.float32) / 255
    J = [(s, x, y) for s in SRC for y in range(n) for x in range(n)]
    with cf.ThreadPoolExecutor(16) as ex: F = dict(zip(J, ex.map(tuile, J)))
    A = np.zeros((N, N, 3), np.float32); Z = np.zeros((N, N), np.float32)
    for (s, x, y), p in F.items():
        t = np.asarray(Image.open(p).convert('RGB'), np.float32); k = np.s_[y * 256:y * 256 + 256, x * 256:x * 256 + 256]
        if s == 'eox': A[k] = t / 255
        else: Z[k] = t[..., 0] * 256 + t[..., 1] + t[..., 2] / 256 - 32768
    return Z, A

if __name__ == '__main__':
    Z, A = lire(); lat = np.degrees(np.arctan(np.sinh(np.pi * (1 - 2 * (np.arange(N) + .5) / N))))
    C, F, mer = relief(A, Z, TOUR / N, lat); C = C.astype(np.float32)
    # la banquise autour du pôle Nord : l'été, elle commence vers 79 à 82 degrés
    r = np.random.default_rng(3)
    def bruit(p, f): b = flou(r.standard_normal((N // p, N // p)).astype(np.float32), f); return np.asarray(Image.fromarray(b / b.std()).resize((N, N), Image.BICUBIC))
    b1, b2 = bruit(32, 3), bruit(8, 2); g = np.clip((lat[:, None] - 80.4 + .75 * b1 + .28 * b2) / .5, 0, 1) * np.where(mer > .3, 1, 0); g = flou(g.astype(np.float32), 1)[..., None]
    ice = np.array([.88, .935, .97], np.float32) * np.clip(1 + .035 * b2 + .02 * b1, .9, 1.06)[..., None]
    ombre = np.clip((g[..., 0] - np.roll(g[..., 0], (-3, -3), (0, 1))) * -1, 0, 1)[..., None]   # le bord des plaques porte une ombre sur l'eau
    C = np.clip(C * (1 - .45 * ombre) * (1 - g) + ice * g, 0, 1)
    # l'Antarctique : ses barrières de glace flottent sur la mer (les altitudes n'y voient que le fond), et la photo s'arrête avant le pôle
    b = Image.new('L', (N, N)); d = ImageDraw.Draw(b)
    for f in glaces():
        G = f['geometry']
        for q in G['coordinates'] if G['type'] == 'MultiPolygon' else [G['coordinates']]:
            d.polygon([((x + 180) / 360 * N, (1 - np.arcsinh(np.tan(np.radians(max(-85.05, y)))) / np.pi) / 2 * N) for x, y in q[0]], fill=255)
    g = flou((np.asarray(b, np.float32) / 255), 1)[..., None]; neige = np.array([.925, .945, .965], np.float32)
    ombre = np.clip((g[..., 0] - np.roll(g[..., 0], (-3, -3), (0, 1))) * -1, 0, 1)[..., None] * (mer > .3)[..., None]
    C = np.clip(C * (1 - .45 * ombre) * (1 - g) + neige * np.clip(1 + .02 * b2 + .012 * b1, .94, 1.04)[..., None] * g, 0, 1); F = F * (1 - g[..., 0]) + .5 * g[..., 0]
    P = KIT / 'moteur/public/cartes'; P.mkdir(exist_ok=True)
    # tout près des pôles, une rangée de la carte devient un tout petit rond : elle prend sa couleur moyenne, sinon elle dessine des rayons
    w = np.clip((np.abs(lat) - 83.4) / 1.4, 0, 1)[:, None].astype(np.float32); w = w * w * (3 - 2 * w)
    M = C.mean(1, keepdims=True); M[lat < 0] = neige
    C = C * (1 - w[..., None]) + M * w[..., None]; F = F * (1 - w) + F.mean(1, keepdims=True) * w
    Image.fromarray((C * 255 + .5).astype(np.uint8)).resize((4096, 4096), Image.LANCZOS).save(P / 'monde-relief.jpg', quality=85, optimize=True, progressive=False)
    Image.fromarray((F * 255 + .5).astype(np.uint8)).resize((3072, 3072), Image.LANCZOS).save(P / 'monde-ombre.jpg', quality=70, optimize=True)
    print({f: (P / f).stat().st_size for f in ('monde-relief.jpg', 'monde-ombre.jpg')})
