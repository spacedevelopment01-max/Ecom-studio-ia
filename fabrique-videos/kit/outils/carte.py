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
import re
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
MUET = {}   # les refus à la suite de chaque serveur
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
        raise SystemExit(f'couche « {nom} » : source inconnue « {src} » (eox ou ign)')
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
TON = {'eox': (1.42, 1.25), 'ign': (1.1, 1.12)}


def eclaircir(im, src):
    force, couleur = TON[src]
    courbe = [round(255 * (1 - (1 - v / 255) ** force)) for v in range(256)]
    return ImageEnhance.Color(im.point(courbe * 3)).enhance(couleur)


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
    c = 256 // k
    dx, dy = (x0 % k) * c, (y0 % k) * c
    return A[dy:dy + (y1 - y0 + 1) * c, dx:dx + (x1 - x0 + 1) * c]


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
                autre = de_secours(src, z, x, y) if manque <= len(cases) * 0.2 else None
                if autre:
                    im.paste(autre, ((x - x0) * 256, (y - y0) * 256))
        if manque > len(cases) * 0.2 and tolerer:
            rates.append(nom)
            info.pop(nom, None)
            continue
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
