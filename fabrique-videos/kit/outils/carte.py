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
  les altitudes et les fonds marins : Terrain Tiles (GMTED2010, SRTM, ETOPO1), sur AWS. Sans elles (réseau), la photo reste plate, et l'outil le dit.
"""
import concurrent.futures as cf
import json
import math
import os
import pathlib
import shutil
import sys
import unicodedata
import urllib.request

from PIL import Image, ImageEnhance

KIT = pathlib.Path(__file__).resolve().parent.parent
CACHE = KIT / 'donnees' / 'cache-tuiles'
SRC = {
    'eox': 'https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless_3857/default/g/{z}/{y}/{x}.jpg',
    'ign': ('https://data.geopf.fr/wmts?SERVICE=WMTS&REQUEST=GetTile&VERSION=1.0.0&LAYER=ORTHOIMAGERY.ORTHOPHOTOS&STYLE=normal'
            '&TILEMATRIXSET=PM&TILEMATRIX={z}&TILEROW={y}&TILECOL={x}&FORMAT=image/jpeg'),
    'ter': 'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png',
}
CREDITS = {
    'eox': 'Sentinel-2 cloudless by EOX IT Services GmbH (Contains modified Copernicus Sentinel data 2016), CC BY 4.0',
    'ign': 'Photos aériennes : IGN, Licence Ouverte',
    'ter': 'Relief : Terrain Tiles (GMTED2010, SRTM, ETOPO1), Mapzen sur AWS',
}
RELIEF_MAX = 11   # au-delà, la photo montre déjà le relief
MONDE = KIT / 'moteur' / 'public' / 'cartes'
FICHES = KIT / 'moteur' / 'src' / 'formats' / 'pays-fiches.json'
ZOOM_MAX = {'eox': 14, 'ign': 18}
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
        try:
            req = urllib.request.Request(SRC[src].format(z=z, x=x, y=y), headers={'User-Agent': 'Clap (cartes de video)'})
            with urllib.request.urlopen(req, timeout=60) as r:
                data = r.read()
            if len(data) > 500:
                f.write_bytes(data)
                return f
        except Exception:
            pass
    return None


def verifier(nom, c):
    if not (isinstance(c, list) and len(c) == 6):
        raise SystemExit(f'couche « {nom} » : il faut [source, zoom, ouest, est, nord, sud]')
    src, z, lo0, lo1, la0, la1 = c
    if src not in ZOOM_MAX:
        raise SystemExit(f'couche « {nom} » : source inconnue « {src} » (eox ou ign)')
    if not (isinstance(z, int) and 0 <= z <= ZOOM_MAX[src]):
        raise SystemExit(f'couche « {nom} » : zoom {z} impossible pour {src} (0 à {ZOOM_MAX[src]})')
    if not (-180 <= lo0 < lo1 <= 180 and -85 <= la1 < la0 <= 85):
        raise SystemExit(f'couche « {nom} » : ouest < est et nord > sud, en degrés')
    x0, x1 = int(tx(lo0, z)), min(int(tx(lo1, z)), 2 ** z - 1)
    y0, y1 = int(ty(la0, z)), min(int(ty(la1, z)), 2 ** z - 1)
    l, h = (x1 - x0 + 1) * 256, (y1 - y0 + 1) * 256
    if max(l, h) > COTE_MAX:
        raise SystemExit(f'couche « {nom} » : {l} × {h} pixels, trop grande (au plus {COTE_MAX}) : baisse le zoom ou la zone')
    return src, z, x0, x1, y0, y1


# 3.33 : la photo est éclaircie ici, une fois pour toutes, par une courbe qui relève les ombres sans brûler les parties claires.
# Avant, le moteur multipliait toutes les couleurs à chaque image du film : les déserts et les plages devenaient des taches jaunes.
TON = {'eox': (1.42, 1.25), 'ign': (1.1, 1.12)}


def eclaircir(im, src):
    force, couleur = TON[src]
    courbe = [round(255 * (1 - (1 - v / 255) ** force)) for v in range(256)]
    return ImageEnhance.Color(im.point(courbe * 3)).enhance(couleur)


def altitudes(z, x0, x1, y0, y1):
    """les altitudes de la zone (mètres), deux fois moins fines que la photo ; None si elles ne viennent pas"""
    import numpy as np
    q = z - 1
    cases = [(x, y) for y in range(y0 // 2, y1 // 2 + 1) for x in range(x0 // 2, x1 // 2 + 1)]
    with cf.ThreadPoolExecutor(16) as ex:
        faits = dict(zip(cases, ex.map(lambda a: tuile('ter', q, *a), cases)))
    A = np.zeros(((y1 // 2 - y0 // 2 + 1) * 256, (x1 // 2 - x0 // 2 + 1) * 256), np.float32)
    manque = 0
    for (x, y), f in faits.items():
        try:
            t = np.asarray(Image.open(f).convert('RGB'), np.float32)
            A[(y - y0 // 2) * 256:(y - y0 // 2 + 1) * 256, (x - x0 // 2) * 256:(x - x0 // 2 + 1) * 256] = t[..., 0] * 256 + t[..., 1] + t[..., 2] / 256 - 32768
        except Exception:
            manque += 1
    if manque > len(cases) * 0.04:
        return None
    dx, dy = (x0 % 2) * 128, (y0 % 2) * 128
    return A[dy:dy + (y1 - y0 + 1) * 128, dx:dx + (x1 - x0 + 1) * 128]


def simple(x): return ''.join(c for c in unicodedata.normalize('NFD', x.lower()) if c.isalpha() and c.isascii())


def fiches():
    F = json.loads(FICHES.read_text(encoding='utf-8'))
    return F, {**{simple(f['nom']): k for k, f in F.items()}, **{simple(k): k for k in F}}


def couches_des_pays(noms):
    """la zone et la finesse de chaque pays, d'après sa taille à l'écran ; un pays que la carte du monde montre déjà bien n'a pas de couche"""
    import difflib
    F, N = fiches()
    spec = {}
    for nom in noms:
        cle = N.get(simple(nom))
        if not cle:
            proches = [F[N[p]]['nom'] for p in difflib.get_close_matches(simple(nom), list(N), 3, .6)]
            raise SystemExit(f'pays inconnu : « {nom} »' + (f' (peut-être {", ".join(dict.fromkeys(proches))} ?)' if proches else '') + ' ; la liste : python3 outils/carte.py --liste')
        f = F[cle]
        lon, lat = f['c']
        c = math.cos(math.radians(lat))
        z = math.ceil(math.log2(2 * math.pi * c * f['e'] * .8 / 256) - .35)
        if z < 5:
            continue
        d = 180 / math.pi / f['e']
        spec[simple(f['nom'])] = ['eox', min(z, 10), max(-180, lon - 700 * d / c), min(180, lon + 700 * d / c), min(84, lat + 1330 * d), max(-80, lat - 800 * d)]
    return spec


def construire(dossier, spec):
    sortie = pathlib.Path(dossier) / 'medias' / 'carte'
    sortie.mkdir(parents=True, exist_ok=True)
    plan = {nom: verifier(nom, c) for nom, c in spec.items()}
    fichier = sortie / 'couches.json'
    info = json.loads(fichier.read_text(encoding='utf-8')) if fichier.exists() else {}
    sources = set()
    for nom, (src, z, x0, x1, y0, y1) in plan.items():
        if src == 'eox' and z <= 4 and x0 == 0 and x1 == 2 ** z - 1 and (MONDE / 'monde-relief.jpg').exists():   # le monde entier : Clap l'a déjà, en relief
            shutil.copy(MONDE / 'monde-relief.jpg', sortie / f'{nom}.jpg')
            info[nom] = {'x0': 0, 'y0': 0, 'x1': 1, 'y1': 1, 'l': 4096, 'h': 4096, 'ton': 1}
            sources |= {'eox', 'ter'}
            print(f'{nom} : la carte du monde de Clap')
            continue
        cases = [(x, y) for y in range(y0, y1 + 1) for x in range(x0, x1 + 1)]
        with cf.ThreadPoolExecutor(8) as ex:
            faits = dict(zip(cases, ex.map(lambda a: tuile(src, z, *a), cases)))
        im = Image.new('RGB', ((x1 - x0 + 1) * 256, (y1 - y0 + 1) * 256), (22, 38, 28))
        manque = 0
        for (x, y), f in faits.items():
            try:
                im.paste(Image.open(f).convert('RGB'), ((x - x0) * 256, (y - y0) * 256))
            except Exception:
                manque += 1
        if manque > len(cases) * 0.2:
            raise SystemExit(f'couche « {nom} » : {manque} tuiles sur {len(cases)} n’ont pas pu être téléchargées (réseau ?) ; rien n’est écrit')
        n = 2 ** z
        alt = altitudes(z, x0, x1, y0, y1) if src == 'eox' and 2 <= z <= RELIEF_MAX else None
        if alt is not None:
            sys.path.insert(0, str(KIT / 'outils'))
            import relief
            im, ombre = relief.carte(im, alt, relief.TOUR / n / 256, y0 / n, (y1 + 1) / n, max(1, min(3, (os.cpu_count() or 2) - 1)))
            ombre.save(sortie / f'{nom}-ombre.jpg', quality=78)
            sources.add('ter')
        else:
            im = eclaircir(im, src)
            if src == 'eox' and z <= RELIEF_MAX:
                print(f'{nom} : les altitudes ne sont pas venues (réseau ?), la carte reste plate')
        im.save(sortie / f'{nom}.jpg', quality=87)
        info[nom] = {'x0': x0 / n, 'y0': y0 / n, 'x1': (x1 + 1) / n, 'y1': (y1 + 1) / n, 'l': im.size[0], 'h': im.size[1], 'ton': 1, **({'ombre': 1} if alt is not None else {})}
        sources.add(src)
        print(f'{nom} : {im.size[0]} × {im.size[1]} pixels' + (f', {manque} tuiles manquantes' if manque else ''))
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
        spec = couches_des_pays(a[2:])
    elif a[1] == '--fichier':
        spec = json.loads(pathlib.Path(a[2]).read_text(encoding='utf-8'))
    else:
        spec = json.loads(a[1])
    construire(a[0], spec)
