#!/usr/bin/env python3
"""Les cartes satellite des styles « De chaque pays » et « Et si c'était chez toi ? » (depuis 3.08), gratuites.

Assemble des tuiles de photos vues du ciel en grandes images, une par « couche », dans <dossier>/medias/carte/ :
<nom>.jpg et couches.json (la place de chaque couche en Mercator normalisé ; « ton » : la photo est déjà éclaircie), que FondSatellite (moteur/src/formats/
satellite.tsx) pose sous la caméra. La première couche est le fond toujours visible (la plus large) ; les suivantes,
plus fines, n'apparaissent que quand la caméra s'en approche.

Sources libres, sans clé :
  eox : Sentinel-2 sans nuages 2016 d'EOX (le monde entier, net jusqu'au zoom 13 environ) — CC BY 4.0,
        « Sentinel-2 cloudless by EOX IT Services GmbH (Contains modified Copernicus Sentinel data 2016) » ;
  ign : photos aériennes de l'IGN (France seulement, très net jusqu'au zoom 17) — Licence Ouverte, « IGN ».

Usage :
  python3 outils/carte.py <dossier> '{"monde": ["eox", 4, -180, 180, 80, -60], "paris": ["ign", 12, 1.9, 2.9, 49.1, 48.6]}'
  python3 outils/carte.py <dossier> --fichier <spec.json>
Chaque couche : [source, zoom, longitude ouest, longitude est, latitude nord, latitude sud]. Plus le zoom est grand, plus
l'image est nette et lourde : l'outil refuse une couche de plus de 8192 pixels de côté (prends un zoom plus petit ou une
zone plus petite). Les tuiles téléchargées restent dans donnees/cache-tuiles/ (une seconde vidéo au même endroit ne
retélécharge rien). Les crédits à écrire dans la description sont dans medias/carte/CREDITS.txt.
"""
import concurrent.futures as cf
import json
import math
import os
import pathlib
import sys
import urllib.request

from PIL import Image, ImageEnhance

KIT = pathlib.Path(__file__).resolve().parent.parent
CACHE = KIT / 'donnees' / 'cache-tuiles'
SRC = {
    'eox': 'https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless_3857/default/g/{z}/{y}/{x}.jpg',
    'ign': ('https://data.geopf.fr/wmts?SERVICE=WMTS&REQUEST=GetTile&VERSION=1.0.0&LAYER=ORTHOIMAGERY.ORTHOPHOTOS&STYLE=normal'
            '&TILEMATRIXSET=PM&TILEMATRIX={z}&TILEROW={y}&TILECOL={x}&FORMAT=image/jpeg'),
}
CREDITS = {
    'eox': 'Sentinel-2 cloudless by EOX IT Services GmbH (Contains modified Copernicus Sentinel data 2016), CC BY 4.0',
    'ign': 'Photos aériennes : IGN, Licence Ouverte',
}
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
    if src not in SRC:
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


def construire(dossier, spec):
    sortie = pathlib.Path(dossier) / 'medias' / 'carte'
    sortie.mkdir(parents=True, exist_ok=True)
    plan = {nom: verifier(nom, c) for nom, c in spec.items()}
    fichier = sortie / 'couches.json'
    info = json.loads(fichier.read_text(encoding='utf-8')) if fichier.exists() else {}
    sources = set()
    for nom, (src, z, x0, x1, y0, y1) in plan.items():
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
        eclaircir(im, src).save(sortie / f'{nom}.jpg', quality=87)
        n = 2 ** z
        info[nom] = {'x0': x0 / n, 'y0': y0 / n, 'x1': (x1 + 1) / n, 'y1': (y1 + 1) / n, 'l': im.size[0], 'h': im.size[1], 'ton': 1}
        sources.add(src)
        print(f'{nom} : {im.size[0]} × {im.size[1]} pixels' + (f', {manque} tuiles manquantes' if manque else ''))
    fichier.write_text(json.dumps(info, indent=1), encoding='utf-8')
    credits = sortie / 'CREDITS.txt'
    deja = set(credits.read_text(encoding='utf-8').splitlines()) if credits.exists() else set()
    credits.write_text('\n'.join(sorted(deja | {CREDITS[s] for s in sources})) + '\n', encoding='utf-8')
    return info


if __name__ == '__main__':
    a = sys.argv[1:]
    if len(a) < 2:
        raise SystemExit(__doc__)
    if a[1] == '--fichier':
        spec = json.loads(pathlib.Path(a[2]).read_text(encoding='utf-8'))
    else:
        spec = json.loads(a[1])
    construire(a[0], spec)
