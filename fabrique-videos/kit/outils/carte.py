#!/usr/bin/env python3
"""Les cartes en relief des styles « De chaque pays » et « Et si c'était chez toi ? », gratuites.

« De chaque pays » : une seule commande, avec les pays de la vidéo (en français ou en anglais, dans n'importe quel ordre) :
  python3 outils/carte.py <dossier> --pays France Japon "États-Unis" "Côte d'Ivoire"
L'outil choisit lui-même la zone et la finesse de chaque pays. Un grand pays n'a besoin de rien : la carte du monde de Clap suffit.
  python3 outils/carte.py --liste [début du nom]      les pays que Clap connaît, avec le nom à écrire dans `geo`

Zones choisies à la main (« Et si c'était chez toi ? ») :
  python3 outils/carte.py <dossier> '{"monde": ["eox", 4, -180, 180, 80, -60], "paris": ["ign", 12, 1.9, 2.9, 49.1, 48.6]}'
  python3 outils/carte.py <dossier> --fichier <spec.json>
Chaque couche : [source, zoom, longitude ouest, longitude est, latitude nord, latitude sud]. Plus le zoom est grand, plus
l'image est nette et lourde : l'outil refuse une couche de plus de 8192 pixels de côté (prends un zoom plus petit ou une
zone plus petite).

Tout va dans <dossier>/medias/carte/ : <nom>.jpg, <nom>-ombre.jpg (le relief seul, pour les drapeaux) et couches.json (la place de chaque couche
en Mercator normalisé ; « ton » : la photo est déjà éclaircie ; « ombre » : elle a son relief). Les tuiles téléchargées restent dans
donnees/cache-tuiles/ (une seconde vidéo au même endroit ne retélécharge rien). Les crédits à écrire dans la description : medias/carte/CREDITS.txt.

Sources libres, sans clé :
  eox : Sentinel-2 sans nuages 2016 d'EOX (le monde entier, net jusqu'au zoom 13 environ) — CC BY 4.0,
        « Sentinel-2 cloudless by EOX IT Services GmbH (Contains modified Copernicus Sentinel data 2016) » ;
  ign : photos aériennes de l'IGN (France seulement, très net jusqu'au zoom 17) — Licence Ouverte, « IGN » ;
  usgs : photos aériennes des États-Unis (là-bas seulement, net jusqu'au zoom 16) — domaine public, « USGS » ;
  les altitudes et les fonds marins : Terrain Tiles (GMTED2010, SRTM, ETOPO1), sur AWS. Sans elles (réseau), la photo reste plate, et l'outil le dit.
"""
try: import aide   # « --help » : le mode d’emploi, tout de suite
except ImportError: pass   # sans lui, il ne manque que le mode d’emploi
import concurrent.futures as cf
import json
import math
import os
import pathlib
import re
import shutil
import sys
import unicodedata
import urllib.request

from PIL import Image, ImageEnhance, ImageFilter

KIT = pathlib.Path(__file__).resolve().parent.parent
CACHE = KIT / 'donnees' / 'cache-tuiles'
SRC = {
    'eox': 'https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless_3857/default/g/{z}/{y}/{x}.jpg',
    'ign': ('https://data.geopf.fr/wmts?SERVICE=WMTS&REQUEST=GetTile&VERSION=1.0.0&LAYER=ORTHOIMAGERY.ORTHOPHOTOS&STYLE=normal'
            '&TILEMATRIXSET=PM&TILEMATRIX={z}&TILEROW={y}&TILECOL={x}&FORMAT=image/jpeg'),
    'usgs': 'https://basemap.nationalmap.gov/arcgis/rest/services/USGSImageryOnly/MapServer/tile/{z}/{y}/{x}',
    'ter': 'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png',
}
MUET = {}   # les refus à la suite de chaque serveur
CREDITS = {
    'eox': 'Sentinel-2 cloudless by EOX IT Services GmbH (Contains modified Copernicus Sentinel data 2016), CC BY 4.0',
    'ign': 'Photos aériennes : IGN, Licence Ouverte',
    'usgs': 'Photos aériennes : USGS, domaine public',
    'ter': 'Relief : Terrain Tiles (GMTED2010, SRTM, ETOPO1), Mapzen sur AWS',
}
RELIEF_MAX = {'eox': 14, 'ign': 13, 'usgs': 13}   # au-delà, la photo montre déjà le relief
MONDE = KIT / 'moteur' / 'public' / 'cartes'
FICHES = KIT / 'moteur' / 'src' / 'formats' / 'pays-fiches.json'
ZOOM_MAX = {'eox': 14, 'ign': 18, 'usgs': 16}
COTE_MAX = 8192


def tx(lon, z): return (lon + 180) / 360 * 2 ** z


def ty(lat, z):
    r = math.radians(lat)
    return (1 - math.log(math.tan(r) + 1 / math.cos(r)) / math.pi) / 2 * 2 ** z


def tuile(src, z, x, y):
    f = CACHE / src / str(z) / f'{y}_{x}.jpg'
    if f.exists() and f.stat().st_size > 500:
        return f
    f.parent.mkdir(parents=True, exist_ok=True)
    for _ in range(3):
        if MUET.get(src, 0) >= 12:   # douze refus à la suite : ce serveur ne répond pas, inutile de faire attendre des heures
            return None
        try:
            req = urllib.request.Request(SRC[src].format(z=z, x=x, y=y), headers={'User-Agent': 'Clap (cartes de video)'})
            with urllib.request.urlopen(req, timeout=25) as r:
                data = r.read()
            MUET[src] = 0
            if len(data) > 500:
                f.write_bytes(data)
                return f
            if src == 'eox' and data[:4] == b'\x89PNG':   # en pleine mer, loin de toute côte, EOX répond par une image vide : c'est de l'eau
                mer = CACHE / 'eox' / 'pleine-mer.jpg'
                if not mer.exists():
                    Image.new('RGB', (256, 256), (27, 45, 75)).save(mer, quality=90)
                return mer
        except Exception:
            MUET[src] = MUET.get(src, 0) + 1
    return None


def verifier(nom, c):
    if not (isinstance(c, list) and len(c) == 6):
        raise SystemExit(f'couche « {nom} » : il faut [source, zoom, ouest, est, nord, sud]')
    src, z, lo0, lo1, la0, la1 = c
    if src not in ZOOM_MAX:
        raise SystemExit(f'couche « {nom} » : source inconnue « {src} » (eox, ign ou usgs)')
    if not (isinstance(z, int) and 0 <= z <= ZOOM_MAX[src]):
        raise SystemExit(f'couche « {nom} » : zoom {z} impossible pour {src} (0 à {ZOOM_MAX[src]})')
    if lo0 < -180:   # la ligne de changement de date : la zone se compte alors de 0 à 360
        lo0, lo1 = lo0 + 360, lo1 + 360
    if not (-180 <= lo0 < 180 and lo0 < lo1 <= lo0 + 360 and -85 <= la1 < la0 <= 85):
        raise SystemExit(f'couche « {nom} » : ouest < est et nord > sud, en degrés')
    x0, x1 = int(tx(lo0, z)), int(tx(lo1, z)) if lo1 > 180 else min(int(tx(lo1, z)), 2 ** z - 1)
    y0, y1 = int(ty(la0, z)), min(int(ty(la1, z)), 2 ** z - 1)
    l, h = (x1 - x0 + 1) * 256, (y1 - y0 + 1) * 256
    if max(l, h) > COTE_MAX:
        raise SystemExit(f'couche « {nom} » : {l} × {h} pixels, trop grande (au plus {COTE_MAX}) : baisse le zoom ou la zone')
    return src, z, x0, x1, y0, y1


# 3.33 : la photo est éclaircie ici, une fois pour toutes, par une courbe qui relève les ombres sans brûler les parties claires.
# Avant, le moteur multipliait toutes les couleurs à chaque image du film : les déserts et les plages devenaient des taches jaunes.
TON = {'eox': (1.42, 1.25), 'ign': (1.1, 1.12), 'usgs': (1.1, 1.1)}


DOUX = {'ign': .5, 'usgs': .8}   # leurs verts sont très vifs : adoucis, ils vont avec le reste de la Terre


def eclaircir(im, src):
    force, couleur = TON[src]
    courbe = [round(255 * (1 - (1 - v / 255) ** force)) for v in range(256)]
    return ImageEnhance.Color(im.point(courbe * 3)).enhance(couleur)


def sans_pics(A, pas):
    """une altitude fausse (un point à 1 600 mètres au bord de la mer, près de Cassis) dessinerait une aiguille : un sommet aussi raide
    de tous les côtés n'existe pas, il est ramené au niveau de ses voisins ; `pas` : la taille d'un point, en mètres"""
    import numpy as np
    def tour(a, f):
        for axe in (0, 1):
            p = [(0, 0), (0, 0)]
            p[axe] = (2, 2)
            b, n = np.pad(a, p, 'edge'), a.shape[axe]
            a = f.reduce([b[k:k + n] if axe == 0 else b[:, k:k + n] for k in range(5)])
        return a
    bas = tour(tour(A, np.minimum), np.maximum)
    d, t = A - bas, min(5 * pas, 1.7 * pas + 150)
    pic = (d > t) | ((bas < 5) & (d > 40 + .35 * pas))   # au bord de l'eau, une pointe bien plus basse est déjà une erreur
    if not pic.any():
        return A
    return np.where((tour(pic.astype(np.float32), np.maximum) > 0) & (d > t * .1), np.maximum(bas, np.minimum(A, 4)), A)


# des terres sèches plus basses que la mer, loin d'elle (ouest, est, sud, nord, et de combien de mètres on les remonte) : sans cela, elles seraient peintes en bleu
CREUX = [(35, 36.1, 30.3, 33.3, 450), (-117.6, -116.3, 35.6, 37, 100), (-116.7, -115.1, 32.4, 34, 90), (88, 90.7, 42, 43.7, 170), (25.2, 30.4, 28.5, 30.75, 150), (39.8, 42.3, 10.7, 15, 170),
         (30, 31.3, 29, 29.8, 60), (5.7, 8.9, 33.5, 34.8, 60), (-13.5, -12, 27.2, 28.3, 70), (45.2, 56.8, 36, 49.3, 45), (50.8, 53.4, 42.4, 44.5, 160), (56.6, 59.8, 39.4, 42.6, 100),
         (-69.3, -67.5, -50.1, -48.8, 130), (135.8, 138.8, -30.2, -27, 35), (-72.2, -71, 18.1, 18.9, 60), (2.2, 2.85, 50.93, 51.12, 8)]


def relever(A, z, x0, x1, y0, y1):
    """remonte ces terres-là, en pente douce depuis leurs bords : leur relief ne change pas"""
    import numpy as np
    lon = (x0 + (np.arange(A.shape[1]) + .5) / A.shape[1] * (x1 + 1 - x0)) / 2 ** z * 360 - 180
    lat = np.degrees(np.arctan(np.sinh(np.pi * (1 - 2 * (y0 + (np.arange(A.shape[0]) + .5) / A.shape[0] * (y1 + 1 - y0)) / 2 ** z))))
    plus = None
    for o, e, s, n, h in CREUX:
        if e <= lon[0] or o >= lon[-1] or n <= lat[-1] or s >= lat[0]:
            continue
        f = min(e - o, n - s) / 4
        k = np.clip(np.minimum(lon - o, e - lon) / f, 0, 1)[None] * np.clip(np.minimum(lat - s, n - lat) / f, 0, 1)[:, None]
        plus = np.maximum(0 if plus is None else plus, k * k * (3 - 2 * k) * h)
    return A if plus is None else (A + plus).astype(np.float32)


def altitudes(z, x0, x1, y0, y1, recul=1):
    """les altitudes de la zone (mètres), deux fois moins fines que la photo ; None si elles ne viennent pas. Autour de la ligne de changement
    de date (Tuvalu, Fidji), les cases fines de cette source se recouvrent et laissent des coutures : on y prend le niveau du dessus, qui est juste"""
    import numpy as np
    q, k = z - recul, 2 ** recul
    X, Y = range(x0 // k, x1 // k + 1), range(y0 // k, y1 // k + 1)
    cases = [(x, y) for y in Y for x in X]
    with cf.ThreadPoolExecutor(16) as ex:
        faits = dict(zip(cases, ex.map(lambda a: tuile('ter', q, a[0] % 2 ** q, a[1]), cases)))
    A = np.zeros((len(Y) * 256, len(X) * 256), np.float32)
    manque = 0
    for (x, y), f in faits.items():
        try:
            t = np.asarray(Image.open(f).convert('RGB'), np.float32)
            A[(y - Y[0]) * 256:(y - Y[0] + 1) * 256, (x - X[0]) * 256:(x - X[0] + 1) * 256] = t[..., 0] * 256 + t[..., 1] + t[..., 2] / 256 - 32768
        except Exception:
            manque += 1
    if manque > len(cases) * 0.04:
        return None
    if not manque and recul < 4 and q > 3 and coutures(A):
        return altitudes(z, x0, x1, y0, y1, recul + 1)
    A = sans_pics(A, 40075016.7 / 2 ** q / 256 * math.cos(math.atan(math.sinh(math.pi * (1 - (y0 + y1 + 1) / 2 ** z)))))
    c = 256 // k
    dx, dy = (x0 % k) * c, (y0 % k) * c
    A = relever(A[dy:dy + (y1 - y0 + 1) * c, dx:dx + (x1 - x0 + 1) * c], z, x0, x1, y0, y1)
    if q > 10 and 10 < z <= 18 and float((abs(A) < .6).mean()) > .002:   # de près, cette source met souvent la mer à zéro : sa profondeur se lit deux ou trois niveaux plus haut
        B = altitudes(z, x0, x1, y0, y1, z - 10)
        if B is not None:
            A = np.where(abs(A) < .6, np.minimum(A, np.asarray(Image.fromarray(B).resize(A.shape[::-1], Image.BICUBIC), np.float32)), A)
    return A


def coutures(A):
    """vrai si deux cases voisines ne se suivent pas : le saut à leur bord dépasse de loin la pente habituelle juste à côté"""
    import numpy as np
    for B in (A, A.T):
        for b in range(256, B.shape[1], 256):
            pas = [float(np.abs(B[:, b + i] - B[:, b + i - 1]).mean()) for i in (-1, 0, 1)]
            if pas[1] > 20 and pas[1] > 4 * max(pas[0], pas[2]):
                return True
    return False


def simple(x): return ''.join(c for c in unicodedata.normalize('NFD', x.lower()) if c.isalpha() and c.isascii())


def fiches():
    F = json.loads(FICHES.read_text(encoding='utf-8'))
    return F, {**{simple(f['nom']): k for k, f in F.items()}, **{simple(k): k for k in F}}


def proches_de(nom, F, N):
    import difflib
    return ', '.join(dict.fromkeys(F[N[p]]['nom'] for p in difflib.get_close_matches(simple(nom), list(N), 3, .6)))


def couches_des_pays(noms):
    """la zone et la finesse de chaque pays, d'après sa taille à l'écran ; un pays que la carte du monde montre déjà bien n'a pas de couche"""
    F, N = fiches()
    spec = {}
    for nom in noms:
        cle = N.get(simple(nom))
        if not cle:
            proches = proches_de(nom, F, N)
            raise SystemExit(f'pays inconnu : « {nom} »' + (f' (peut-être {proches} ?)' if proches else '') + ' ; la liste : python3 outils/carte.py --liste')
        f = F[cle]
        lon, lat = f['c']
        c = math.cos(math.radians(lat))
        z = math.ceil(math.log2(2 * math.pi * c * f['e'] * .8 / 256) - .35)
        if z < 5:
            continue
        z, d = min(z, 10), 180 / math.pi / f['e']
        spec[simple(f['nom'])] = ['eox', z, lon - 700 * d / c, lon + 700 * d / c, min(84, lat + 1330 * d), max(-80, lat - 800 * d)]
        if z > 7:   # un petit pays vu de tout près : une seconde carte, plus large, pour l'arrivée et le départ de l'avion
            spec[simple(f['nom']) + '-loin'] = ['eox', z - 2, lon - 2400 * d / c, lon + 2400 * d / c, min(84, lat + 3400 * d), max(-80, lat - 2400 * d)]
    return spec


def cartes_absentes(code, medias):
    """le voyage « De chaque pays » que plans.tsx demande (<VoyageSat etapes=…>) : ses pays inconnus et ses cartes pas encore faites, une phrase chacun"""
    if '<VoyageSat' not in code:
        return []
    F, N = fiches()
    noms = list(dict.fromkeys(a or b for a, b in re.findall(r'\bgeo:\s*(?:"([^"]+)"|\'([^\']+)\')', code)))
    faux, bons = [n for n in noms if simple(n) not in N], [n for n in noms if simple(n) in N]
    L = [f'le pays « {n} » n’existe pas' + (f' : prends {proches_de(n, F, N)}' if proches_de(n, F, N) else '') + ' (la liste : python3 outils/carte.py --liste)' for n in faux]
    fichier = pathlib.Path(medias) / 'carte' / 'couches.json' if medias else None
    if fichier is None or 'couches=' in code:
        return L
    faites = json.loads(fichier.read_text(encoding='utf-8')) if fichier.is_file() else None
    if faites is None or any(c not in faites and c not in faites.get('_sans', []) for n in bons for c in couches_des_pays([n])):
        L.append('les cartes du voyage ne sont pas prêtes : python3 outils/carte.py <dossier> --pays ' + ' '.join(f'"{n}"' for n in bons))
    return L


def de_secours(src, z, x, y):
    """une case qui ne vient pas : la même, prise dans une carte moins fine et agrandie, jamais un carré vide au milieu du paysage"""
    for k in (1, 2, 3):
        f = tuile(src, z - k, (x % 2 ** z) >> k, y >> k) if z > k else None
        if f:
            c = 256 >> k
            a, b = (x % 2 ** k) * c, (y % 2 ** k) * c
            return Image.open(f).convert('RGB').crop((a, b, a + c, b + c)).resize((256, 256), Image.BICUBIC)
    return None


def ailleurs(z, x, y, brut=False):
    """la même case, vue par Sentinel-2 : là où l'IGN et l'USGS s'arrêtent (la mer, un pays voisin)"""
    k = max(0, z - 13)
    f = tuile('eox', z - k, (x % 2 ** z) >> k, y >> k)
    if not f:
        return None
    c = 256 >> k
    a, b = (x % 2 ** k) * c, (y % 2 ** k) * c
    im = Image.open(f).convert('RGB').crop((a, b, a + c, b + c)).resize((256, 256), Image.BICUBIC)
    return im if brut else im.point([min(255, round(v * 1.25 + 8)) for v in range(256)] * 3)


def boucher(im, x0, y0, z):
    """une photo aérienne qui s'arrête en route laisse des morceaux tout noirs ou tout blancs : Sentinel-2 les remplit, le bord se fond"""
    import numpy as np
    a, c = np.asarray(im), 8
    vide = (a.max(2) < 9) | (a.min(2) > 252)
    v = vide.reshape(vide.shape[0] // c, c, vide.shape[1] // c, c).mean((1, 3)) > .97
    if not v.any():
        return im
    g = v.copy()
    for dy in (-1, 0, 1):
        for dx in (-1, 0, 1):
            g |= np.roll(np.roll(np.pad(v, 1), dy, 0), dx, 1)[1:-1, 1:-1]
    fond, k = im.copy(), 256 // c
    for j in range(g.shape[0] // k):
        for i in range(g.shape[1] // k):
            t = ailleurs(z, x0 + i, y0 + j) if g[j * k:(j + 1) * k, i * k:(i + 1) * k].any() else None
            if t:
                fond.paste(t, (i * 256, j * 256))
    return Image.composite(fond, im, Image.fromarray((g * 255).astype(np.uint8)).resize(im.size, Image.BILINEAR))


def fondre(im, x0, y0, z, brut):
    """le bord d'une photo de l'IGN ou de l'USGS se fond dans Sentinel-2, qui prend la suite tout autour : ses couleurs y vont peu à peu, puis la
    photo elle-même ; la couture ne se voit plus quand la caméra s'éloigne. `brut` : la carte aura son relief, comme celle d'à côté"""
    import numpy as np
    L, H = im.width // 256, im.height // 256
    if L < 5 or H < 5:
        return im
    fond, teinte, c = im.copy(), Image.new('RGB', (L * 16, H * 16)), {}
    for j in range(H):
        for i in range(L):
            bord = min(i, j, L - 1 - i, H - 1 - j) < 2
            t = ailleurs(z, x0 + i, y0 + j, brut) if bord else None
            if t:
                fond.paste(t, (i * 256, j * 256))
            # les couleurs d'ensemble de Sentinel-2, prises de loin
            v = max(0, z - 4)
            k = z - v
            a = ((x0 + i) >> k, (y0 + j) >> k)
            if a not in c:
                c[a] = ailleurs(v, *a, brut)
            if c[a]:
                p = 256 >> k
                x, y = ((x0 + i) % 2 ** k) * p, ((y0 + j) % 2 ** k) * p
                teinte.paste(c[a].crop((x, y, x + p, y + p)).resize((16, 16), Image.BILINEAR), (i * 16, j * 16))
            else:
                teinte.paste(im.crop((i * 256, j * 256, i * 256 + 256, j * 256 + 256)).resize((16, 16), Image.BOX), (i * 16, j * 16))
    y, x = np.ogrid[:H * 16, :L * 16]
    d = np.minimum(np.minimum(x, L * 16 - 1 - x), np.minimum(y, H * 16 - 1 - y)) / (min(L, H) * 16 * .3)
    k = np.clip(1 - d, 0, 1)
    k = (k * k * (3 - 2 * k))[..., None]
    flou = lambda q: np.asarray(q.filter(ImageFilter.GaussianBlur(6)), np.float32)
    gain = 1 + k * (np.clip((flou(teinte) + 6) / (flou(im.resize((L * 16, H * 16), Image.BOX)) + 6), .35, 2.2) - 1)
    A = np.asarray(im, np.float32) * np.stack([np.asarray(Image.fromarray(gain[..., b].astype(np.float32)).resize(im.size, Image.BILINEAR)) for b in range(3)], -1)
    im = Image.fromarray(np.clip(A, 0, 255).astype(np.uint8))
    del A
    y, x = np.ogrid[:im.height, :im.width]
    d = np.minimum(np.minimum(x, im.width - 1 - x), np.minimum(y, im.height - 1 - y))
    k = np.clip((d - 24) / 440, 0, 1)
    return Image.composite(im, fond, Image.fromarray((k * k * (3 - 2 * k) * 255).astype(np.uint8)))


def construire(dossier, spec, tolerer=False):
    """`tolerer` (les pays) : une carte qui ne vient pas n'arrête rien, la carte du monde de Clap la remplace, moins nette, et on le dit"""
    sortie = pathlib.Path(dossier) / 'medias' / 'carte'
    sortie.mkdir(parents=True, exist_ok=True)
    plan = {nom: verifier(nom, c) for nom, c in spec.items()}
    fichier = sortie / 'couches.json'
    info = json.loads(fichier.read_text(encoding='utf-8')) if fichier.exists() else {}
    sources, rates = set(), []
    for nom, (src, z, x0, x1, y0, y1) in plan.items():
        if src == 'eox' and z <= 4 and x0 == 0 and x1 == 2 ** z - 1 and (MONDE / 'monde-relief.jpg').exists():   # le monde entier : Clap l'a déjà, en relief
            shutil.copy(MONDE / 'monde-relief.jpg', sortie / f'{nom}.jpg')
            info[nom] = {'x0': 0, 'y0': 0, 'x1': 1, 'y1': 1, 'l': 4096, 'h': 4096, 'ton': 1}
            sources |= {'eox', 'ter'}
            print(f'{nom} : la carte du monde de Clap')
            continue
        cases = [(x, y) for y in range(y0, y1 + 1) for x in range(x0, x1 + 1)]
        with cf.ThreadPoolExecutor(8) as ex:
            faits = dict(zip(cases, ex.map(lambda a: tuile(src, z, a[0] % 2 ** z, a[1]), cases)))
        im = Image.new('RGB', ((x1 - x0 + 1) * 256, (y1 - y0 + 1) * 256), (22, 38, 28))
        manque = 0
        for (x, y), f in faits.items():
            try:
                im.paste(Image.open(f).convert('RGB'), ((x - x0) * 256, (y - y0) * 256))
            except Exception:
                manque += 1
                autre = (ailleurs(z, x, y) if src != 'eox' else None) or de_secours(src, z, x, y) if manque <= len(cases) * 0.2 else None
                if autre:
                    im.paste(autre, ((x - x0) * 256, (y - y0) * 256))
        if manque > len(cases) * 0.2 and tolerer:
            rates.append(nom)
            info.pop(nom, None)
            continue
        if manque > len(cases) * 0.2:
            raise SystemExit(f'couche « {nom} » : {manque} tuiles sur {len(cases)} n’ont pas pu être téléchargées (réseau ?) ; rien n’est écrit')
        if src != 'eox':
            im = boucher(im, x0, y0, z)
            if z <= RELIEF_MAX[src]:   # le relief ravive les couleurs : celles-ci, déjà vives, sont d'abord adoucies
                im = ImageEnhance.Color(im).enhance(DOUX.get(src, 1))
            im = fondre(im, x0, y0, z, z <= RELIEF_MAX[src])
        n = 2 ** z
        alt = altitudes(z, x0, x1, y0, y1) if 2 <= z <= RELIEF_MAX[src] else None
        if alt is not None:
            sys.path.insert(0, str(KIT / 'outils'))
            import relief
            im, ombre = relief.carte(im, alt, relief.TOUR / n / 256, y0 / n, (y1 + 1) / n, max(1, min(3, (os.cpu_count() or 2) - 1)), -.5 if src == 'ign' else -9)
            ombre.save(sortie / f'{nom}-ombre.jpg', quality=78)
            sources.add('ter')
        else:
            brute, im = im, eclaircir(im, src)
            if z <= RELIEF_MAX[src]:
                print(f'{nom} : les altitudes ne sont pas venues (réseau ?), la carte reste plate')
            else:
                sys.path.insert(0, str(KIT / 'outils'))
                import relief
                fonds = altitudes(z, x0, x1, y0, y1, max(1, min(8, z - 11)))
                if fonds is not None:
                    im = relief.mer(brute, im, fonds, -.5 if src == 'ign' else -9)
                    sources.add('ter')
            del brute
        im.save(sortie / f'{nom}.jpg', quality=87)
        info[nom] = {'x0': x0 / n, 'y0': y0 / n, 'x1': (x1 + 1) / n, 'y1': (y1 + 1) / n, 'l': im.size[0], 'h': im.size[1], 'ton': 1, **({'ombre': 1} if alt is not None else {})}
        sources.add(src)
        print(f'{nom} : {im.size[0]} × {im.size[1]} pixels' + (f', {manque} tuiles prises dans une carte moins fine' if manque else ''))
    info.pop('_sans', None)
    if rates:   # la vidéo se fait quand même (voir cartes_absentes) ; la même commande, relancée plus tard, ne reprend que ce qui manque
        info['_sans'] = rates
        print('Pas de réponse du serveur des cartes pour ' + ', '.join(rates) + ' : la carte du monde de Clap prend leur place, un peu moins nette. Relance la même commande pour réessayer.')
    fichier.write_text(json.dumps(info, indent=1), encoding='utf-8')
    sources |= {'eox', 'ter'}   # la carte du monde de Clap est toujours dessous
    credits = sortie / 'CREDITS.txt'
    deja = set(credits.read_text(encoding='utf-8').splitlines()) if credits.exists() else set()
    credits.write_text('\n'.join(sorted(deja | {CREDITS[s] for s in sources})) + '\n', encoding='utf-8')
    return info


if __name__ == '__main__':
    a = sys.argv[1:]
    if a[:1] == ['--liste']:
        F, _ = fiches()
        L = sorted(f['nom'] + ('' if k == f['nom'] else f' ({k})') for k, f in F.items() if simple(f['nom']).startswith(simple(' '.join(a[1:]))))
        print(' ; '.join(L) or 'aucun pays ne commence ainsi')
        sys.exit(0)
    if len(a) < 2:
        raise SystemExit(__doc__)
    if a[1] == '--pays':
        construire(a[0], couches_des_pays(a[2:]), tolerer=True)
        sys.exit(0)
    if a[1] == '--fichier':
        spec = json.loads(pathlib.Path(a[2]).read_text(encoding='utf-8'))
    else:
        spec = json.loads(a[1])
    construire(a[0], spec)
