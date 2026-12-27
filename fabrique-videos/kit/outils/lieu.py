#!/usr/bin/env python3
"""Un lieu vu du ciel, avec ses vrais bâtiments en relief (3.34), gratuit et sans clé : pour `<CarteDuCiel lieu="…">` (moteur/src/formats/decryptage.tsx).

En France, l'IGN donne la photo aérienne, la forme exacte et la hauteur de chaque bâtiment : il suffit du nom du lieu.
  python3 outils/lieu.py <dossier> "Palais Bourbon, Paris"
  python3 outils/lieu.py <dossier> "Phare de Cordouan" --nom phare
  python3 outils/lieu.py <dossier> --point 48.8614,2.3181 --nom assemblee     (latitude,longitude : quand le nom ne suffit pas)
Options : --garder 1,4 (seulement ces bâtiments) ; --sans 3,7 (tous, sauf ceux-là) ; --nom <nom court du fichier>.
Il écrit dans <dossier>/medias/carte/ : <nom>.jpg (la photo), <nom>-loin.jpg (les alentours), <nom>.json (les bâtiments) et controle-<nom>.jpg
(les bâtiments gardés, en jaune, numérotés) : REGARDE cette image avant de monter.
Aux États-Unis : la photo de l'USGS (domaine public), sans bâtiment ; ailleurs : la photo de satellite de Sentinel-2 (10 m par point : une île, un
volcan, un aéroport, jamais une maison). Là, un repère de laiton marque le lieu, ou son contour écrit à la main (`contour`, en points de la photo).
Sources : IGN, Licence Ouverte (photo : BD ORTHO, bâtiments : BD TOPO) ; USGS, domaine public ; EOX, CC BY 4.0.
"""
try: import aide   # « --help » : le mode d’emploi, tout de suite
except ImportError: pass   # sans lui, il ne manque que le mode d’emploi
import concurrent.futures as cf
import json
import math
import pathlib
import re
import sys
import unicodedata
import urllib.parse
import urllib.request

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import carte  # noqa: E402
from PIL import Image, ImageChops, ImageDraw, ImageFilter, ImageFont  # noqa: E402

CREDIT = {'ign': 'Photo aérienne et bâtiments : IGN, Licence Ouverte', 'usgs': 'Photo aérienne : USGS, domaine public', 'eox': 'Photo satellite : ' + carte.CREDITS['eox']}
COTE = 2048
MER = (26, 38, 48)
FRANCE = [(41.2, 51.2, -5.3, 9.7), (15.7, 18.2, -63.2, -60.9), (14.3, 15.0, -61.3, -60.7), (2.0, 6.0, -54.7, -51.5), (-21.5, -20.8, 55.1, 55.9), (-13.1, -12.6, 44.9, 45.4), (46.7, 47.2, -56.5, -56.0)]
ETATS_UNIS = [(24.4, 49.4, -125.0, -66.9), (51.0, 71.5, -170.0, -129.0), (18.8, 22.3, -160.4, -154.7)]
# ce qui n'est pas « le lieu » : la place devant, le quartier, le parc
SANS_FENETRES = {'tour, donjon', 'eglise', 'chapelle', 'monument', 'arc de triomphe', 'fort, blockhaus, casemate', 'silo', 'serre', 'arène ou théâtre antique', 'moulin à vent', 'industriel, agricole ou commercial'}
PAS_LE_LIEU = {'espace public', 'divers public ou administratif', 'zone d\'habitation', 'quartier', 'camping'}


def demander(url, p):
    r = urllib.request.Request(url + '?' + urllib.parse.urlencode(p), headers={'User-Agent': 'Clap (cartes de video)'})
    for essai in range(3):
        try:
            with urllib.request.urlopen(r, timeout=45) as f:
                return json.loads(f.read().decode('utf-8'))
        except Exception as e:
            if essai == 2:
                raise SystemExit(f'le service de l’IGN ne répond pas ({e}) : réessaie dans une minute, ou prends une autre pièce')


def formes(couche, cql, n=300):
    return demander('https://data.geopf.fr/wfs/ows', {'SERVICE': 'WFS', 'VERSION': '2.0.0', 'REQUEST': 'GetFeature', 'TYPENAMES': 'BDTOPO_V3:' + couche, 'OUTPUTFORMAT': 'application/json',
                                                     'SRSNAME': 'EPSG:4326', 'COUNT': n, 'CQL_FILTER': cql}).get('features', [])


def mots(s):
    s = unicodedata.normalize('NFD', s.lower())
    return [m for m in re.findall(r'[a-z0-9]+', ''.join(c for c in s if unicodedata.category(c) != 'Mn')) if len(m) > 2 and m not in ('les', 'des', 'une', 'sur', 'sous', 'aux', 'saint', 'sainte')]


def ressemble(a, b):
    """la part des mots de b qui sont dans a"""
    A, B = set(mots(a)), mots(b)
    return sum(m in A for m in B) / len(B) if B else 0


def dans(x, y, anneau):
    d = False
    for (ax, ay), (bx, by) in zip(anneau, anneau[1:] + anneau[:1]):
        if (ay > y) != (by > y) and x < (bx - ax) * (y - ay) / (by - ay) + ax:
            d = not d
    return d


def aire(a):
    return sum(p[0] * q[1] - q[0] * p[1] for p, q in zip(a, a[1:] + a[:1])) / 2


def polygones(f):
    g = f.get('geometry') or {}
    return [[[(p[0], p[1]) for p in anneau] for anneau in poly] for poly in ([g['coordinates']] if g.get('type') == 'Polygon' else g.get('coordinates') or [])]


def alleger(P, tol):
    """enlève les points qui ne changent pas la forme (Douglas et Peucker)"""
    if len(P) < 4:
        return P

    def suite(i, j):
        (ax, ay), (bx, by) = P[i], P[j]
        n = math.hypot(bx - ax, by - ay) or 1e-9
        loin, k = max(((abs((bx - ax) * (P[m][1] - ay) - (by - ay) * (P[m][0] - ax)) / n, m) for m in range(i + 1, j)), default=(0, 0))
        return suite(i, k)[:-1] + suite(k, j) if loin > tol else [P[i], P[j]]
    P = P[:-1] if P[0] == P[-1] else P
    k = max(range(1, len(P)), key=lambda m: math.hypot(P[m][0] - P[0][0], P[m][1] - P[0][1]))
    P = P + [P[0]]
    return suite(0, k)[:-1] + suite(k, len(P) - 1)[:-1]


# le mot qu'on dit, et celui de l'IGN
AUTRES_MOTS = [(r'\bprison\b', ('centre pénitentiaire', 'maison d\'arrêt', 'maison centrale')), (r'\bcentrale nucl[ée]aire\b', ('centrale électrique',)), (r'\b(hôtel de ville)\b', ('mairie',))]


def floutee(im):
    """vrai si l'État a flouté ce lieu sur la photo (une prison, une base militaire, un palais) : de gros carrés d'une seule couleur, aux bords bien droits"""
    try:
        import numpy as np
    except ImportError:
        return False
    d = COTE // 4
    a = np.asarray(im.convert('L').crop((d, d, d + 1009, d + 1009)), dtype=np.float32)
    gx, gy = np.abs(np.diff(a, axis=1))[:1008, :1008], np.abs(np.diff(a, axis=0))[:1008, :1008]
    grand, petit = np.maximum(gx, gy), np.minimum(gx, gy)
    somme = lambda q: q.reshape(21, 48, 21, 48).sum(axis=(1, 3))  # noqa: E731
    bords, droits, plats = somme(grand > 9), somme((grand > 9) & (petit < 0.2 * grand)), somme(grand < 3) / 2304
    return bool(((bords > 40) & (droits > 0.62 * bords) & (plats > 0.5)).mean() > 0.1)


def trouver(nom):
    """les lieux qui répondent à ce nom, du plus ressemblant au moins ressemblant : (note, nom, ville, [longitude, latitude])"""
    fiches = []
    for q in [nom] + [re.sub(m, a, nom, flags=re.I) for m, A in AUTRES_MOTS for a in A if re.search(m, nom, flags=re.I)]:
        for f in demander('https://data.geopf.fr/geocodage/search', {'q': q, 'index': 'poi,address', 'limit': 15}).get('features', []):
            p = f['properties']
            n = p.get('toponym') or p.get('label') or ''
            cat = ' '.join(p.get('category') or []) if isinstance(p.get('category'), list) else str(p.get('category') or '')
            ville = p.get('city')
            ville = str((ville or [''])[0] if isinstance(ville, list) else ville or '')
            # tous les mots demandés sont là (dans le nom ou la ville), et le nom n'en a pas d'autres (« rue de l'Arc de Triomphe » n'est pas l'arc)
            note = 0.4 * (p.get('score') or 0) + 0.45 * ressemble(f'{n} {ville}', q) + 0.25 * ressemble(q, n) + (0.10 if 'intérêt' in cat or 'construction' in cat else 0) + (0.05 if p.get('_type') == 'poi' else 0) - (0.3 if re.search('hydrographie|lieu-dit|transport|orographique|commune', cat) else 0)
            fiches.append((note, n, ville, f['geometry']['coordinates'], p.get('_type') == 'address' or bool(re.search('intérêt|construction|bâtiment', cat))))
    fiches.sort(key=lambda x: -x[0])
    return fiches


def hauteur(p):
    h = p.get('hauteur')
    if h:
        return float(h), True
    haut, bas = p.get('altitude_maximale_toit') or p.get('altitude_minimale_toit'), p.get('altitude_minimale_sol') or p.get('altitude_maximale_sol')
    if haut and bas and haut - bas > 1.5:
        return float(haut - bas), True
    return float(p.get('nombre_d_etages') or 3) * 3.4, False


def photo(src, z, X, Y, cote):
    """un carré de photo de `cote` points autour du point (X, Y) du monde au zoom z"""
    x0, y0 = round(X - cote / 2), round(Y - cote / 2)
    C = [(x, y) for y in range(y0 // 256, (y0 + cote - 1) // 256 + 1) for x in range(x0 // 256, (x0 + cote - 1) // 256 + 1)]
    with cf.ThreadPoolExecutor(8) as ex:
        F = dict(zip(C, ex.map(lambda a: carte.tuile(src, z, *a), C)))
    im, manque = Image.new('RGB', (cote, cote), MER), 0
    for (x, y), f in F.items():
        try:
            t = Image.open(f).convert('RGB')
            # une case d'une seule couleur est vide : la mer, ou une zone que la source ne montre pas
            if all(a == b for a, b in t.getextrema()):
                manque += 1
            else:
                im.paste(t, (x * 256 - x0, y * 256 - y0))
        except Exception:
            manque += 1
    if not manque:
        return im, 0
    # la mer sans photo est blanche chez l'IGN, avec un bord en biais : on la peint en mer
    blanc = im.convert('L').point(lambda v: 255 if v > 252 else 0).resize((cote // 8, cote // 8), Image.BOX).point(lambda v: 255 if v > 250 else 0)
    large = blanc.filter(ImageFilter.MinFilter(3)).filter(ImageFilter.MaxFilter(7)).resize((cote, cote), Image.BICUBIC).point(lambda v: 255 if v > 100 else 0)
    im.paste(MER, (0, 0), ImageChops.multiply(large, im.convert('L').point(lambda v: 255 if v > 236 else 0)))
    return im, manque / len(C)


def main():
    a = sys.argv[1:]
    if len(a) < 2:
        raise SystemExit(__doc__)
    opt, reste = {}, []
    while a:
        x = a.pop(0)
        if x.startswith('--'):
            opt[x[2:]] = a.pop(0) if a else ''
        else:
            reste.append(x)
    inconnues = set(opt) - {'nom', 'point', 'garder', 'sans'}
    if inconnues or not reste:
        raise SystemExit(__doc__)
    dossier, nom = pathlib.Path(reste[0]), ' '.join(reste[1:]).strip()
    numeros = {k: {int(n) for n in re.findall(r'\d+', opt.get(k, ''))} for k in ('garder', 'sans')}
    trouve, ville, sur = nom, '', True
    if opt.get('point'):
        try:
            la, lo = (float(v) for v in opt['point'].split(','))
        except ValueError:
            raise SystemExit('--point : latitude,longitude en degrés, avec un point (48.8614,2.3181)')
    elif nom:
        L = trouver(nom)
        if not L or L[0][0] < 0.78:
            raise SystemExit(f'« {nom} » introuvable en France' + (' ; le plus proche : ' + ' ; '.join(f'{x[1]} ({x[2]})' for x in L[:4]) if L else '') + '. Donne la ville, ou la place exacte : --point <latitude>,<longitude>')
        note, trouve, ville, (lo, la), sur = L[0]
        ailleurs = [v for x, n, v, _, _ in L[1:] if x > note - 0.06 and mots(n) == mots(trouve) and v and v != ville]
        if ailleurs:
            print(f'ATTENTION, plusieurs lieux portent ce nom : {ville} (gardé), ' + ', '.join(dict.fromkeys(ailleurs)) + '. Pas le bon ? Ajoute la ville au nom, ou donne --point <latitude>,<longitude>')
    else:
        raise SystemExit(__doc__)
    ici = lambda zones: any(s <= la <= n and o <= lo <= e for s, n, o, e in zones)  # noqa: E731
    src = 'ign' if ici(FRANCE) else 'usgs' if ici(ETATS_UNIS) else 'eox'
    court = re.sub(r'[^a-z0-9]+', '-', ''.join(c for c in unicodedata.normalize('NFD', (opt.get('nom') or trouve or 'lieu').lower()) if unicodedata.category(c) != 'Mn')).strip('-')[:40] or 'lieu'

    # les bâtiments du lieu : ceux de son site (« Assemblée nationale », une mairie, une prison, une centrale), sinon celui qui est là
    B, site = [], None
    metre_la = 111320 * math.cos(math.radians(la))
    if src == 'ign':
        pt = f'SRID=4326;POINT({lo} {la})'
        notes = []
        for z in formes('zone_d_activite_ou_d_interet', f'DWITHIN(geometrie,{pt},70,meters)', 40):
            p, t = z['properties'], z['properties'].get('toponyme') or ''
            if str(p.get('nature') or '').lower() in PAS_LE_LIEU:
                continue
            P = polygones(z)
            dedans = any(dans(lo, la, q[0]) for q in P if q)
            r = ressemble(f'{nom} {trouve}', t)
            if dedans or r >= 0.6:
                notes.append((2 * dedans + 3 * r - 0.12 * math.log10(max(10, sum(abs(aire(q[0])) for q in P if q) * 111320 * metre_la)), t, p.get('nature'), P))
        if notes:
            notes.sort(key=lambda x: -x[0])
            _, t, nature, P = notes[0]
            site = (t or trouve, nature)
            xs, ys = [q[0] for poly in P for q in poly[0]], [q[1] for poly in P for q in poly[0]]
            for f in formes('batiment', f'BBOX(geometrie,{min(xs)},{min(ys)},{max(xs)},{max(ys)},\'EPSG:4326\')', 500):
                q = [poly for poly in polygones(f) if poly]
                pts = [v for poly in q for v in poly[0]]
                if not pts:
                    continue
                # un bâtiment du site : la moitié de ses points y sont (un peu rentrés : le bord du site suit souvent ses murs)
                mx, my = sum(p[0] for p in pts) / len(pts), sum(p[1] for p in pts) / len(pts)
                if sum(any(dans(x + 0.04 * (mx - x), y + 0.04 * (my - y), z[0]) for z in P) for x, y in pts) / len(pts) >= 0.5:
                    B.append(f)
        if not B:
            site, C = None, []
            for f in formes('batiment', f'DWITHIN(geometrie,{pt},60,meters)', 80):
                q = [poly for poly in polygones(f) if poly]
                if not q:
                    continue
                d = 0 if any(dans(lo, la, poly[0]) for poly in q) else min(math.hypot((x - lo) * metre_la, (y - la) * 111320) for poly in q for x, y in poly[0])
                surface = sum(abs(aire(poly[0])) for poly in q) * 111320 * metre_la
                C.append((d + (25 if surface < 40 else 0), f))
            if C:
                # le bâtiment qui est là, et ceux qui sont pris dans lui (les étages d'une tour, un dôme sur son toit)
                B = [min(C, key=lambda c: c[0])[1]]
                contour = [poly[0] for poly in polygones(B[0]) if poly]
                for _, f in C:
                    pts = [v for poly in polygones(f) if poly for v in poly[0]]
                    mx, my = sum(p[0] for p in pts) / len(pts), sum(p[1] for p in pts) / len(pts)
                    if f is not B[0] and any(dans(mx, my, c) for c in contour) and sum(any(dans(x + 0.1 * (mx - x), y + 0.1 * (my - y), c) for c in contour) for x, y in pts) >= 0.7 * len(pts):
                        B.append(f)

    # un phare, une cheminée, une éolienne : l'IGN connaît leur place et leur hauteur, pas leur tour de taille
    tours = []
    if src == 'ign':
        for f in formes('construction_ponctuelle', f'DWITHIN(geometrie,{pt},{180 if site else 60},meters)', 40):
            p, r = f['properties'], {'phare': 4.6, 'cheminée': 3.4, 'eolienne': 2.4, 'éolienne': 2.4, 'minaret': 2.6}.get(str(f['properties'].get('nature') or '').lower())
            x, y = f['geometry']['coordinates'][:2]
            if r and (p.get('hauteur') or 0) > 8 and (not site or any(dans(x, y, q[0]) for q in P)):
                a = [(x + r * math.cos(k * math.pi / 9) / metre_la, y + r * math.sin(k * math.pi / 9) / 111320) for k in range(18)]
                tours.append({'properties': {'nature': 'Tour, donjon', 'hauteur': p['hauteur']}, 'geometry': {'type': 'Polygon', 'coordinates': [a + a[:1]]}})
    B += tours[:8]

    # à quel zoom : le lieu tient dans la moitié de la photo
    pts = [v for f in B for poly in polygones(f) for v in poly[0]] or [(lo, la)]
    clo, cla = (min(p[0] for p in pts) + max(p[0] for p in pts)) / 2, (min(p[1] for p in pts) + max(p[1] for p in pts)) / 2
    large = max(60 if B else 900, 2 * max(math.hypot((x - clo) * metre_la, (y - cla) * 111320) for x, y in pts))
    par_point = lambda z: 156543.034 * math.cos(math.radians(cla)) / 2 ** z  # noqa: E731
    z = max(12, min({'ign': 19, 'usgs': 16, 'eox': 14}[src], int(math.floor(math.log2(1000 * 156543.034 * math.cos(math.radians(cla)) / large)))))
    X, Y = carte.tx(clo, z) * 256, carte.ty(cla, z) * 256
    im, manque = photo(src, z, X, Y, COTE)
    if manque > (0.75 if B else 0.4) and src != 'eox':
        src, B, z = 'eox', [], 13
        X, Y = carte.tx(clo, z) * 256, carte.ty(cla, z) * 256
        im, manque = photo(src, z, X, Y, COTE)
    if manque > 0.5:
        raise SystemExit('la photo du ciel n’a pas pu être téléchargée (réseau ?) : rien n’est écrit')
    loin, manque = photo(src, z - 2, X / 4, Y / 4, COTE)

    # les bâtiments en points de la photo
    G = []
    for f in sorted(B, key=lambda f: -sum(abs(aire(q[0])) for q in polygones(f)))[:70]:
        h, connue = hauteur(f['properties'])
        for poly in polygones(f):
            vers = lambda an: [(carte.tx(x, z) * 256 - X + COTE / 2, carte.ty(y, z) * 256 - Y + COTE / 2) for x, y in an]  # noqa: E731
            P = alleger(vers(poly[0]), 0.45 / par_point(z))
            if len(P) >= 3 and abs(aire(P)) * par_point(z) ** 2 >= 9:
                G.append({'h': round(h, 1), 'connue': connue, 'n': int(str(f['properties'].get('nature') or '').lower() in SANS_FENETRES), 'p': [[round(x, 1), round(y, 1)] for x, y in P], 't': [[[round(x, 1), round(y, 1)] for x, y in alleger(vers(t), 0.45 / par_point(z))] for t in poly[1:] if abs(aire(vers(t))) * par_point(z) ** 2 > 12]})
    garder = [(i + 1, b) for i, b in enumerate(G) if (not numeros['garder'] or i + 1 in numeros['garder']) and i + 1 not in numeros['sans']]
    if G and not garder:
        raise SystemExit(f'plus aucun bâtiment : les numéros vont de 1 à {len(G)}')

    flou = src == 'ign' and floutee(im)
    sortie = dossier / 'medias' / 'carte'
    sortie.mkdir(parents=True, exist_ok=True)
    im.save(sortie / f'{court}.jpg', quality=88)
    loin.save(sortie / f'{court}-loin.jpg', quality=84)
    rayon = max((math.hypot(x - COTE / 2, y - COTE / 2) for _, b in garder for x, y in b['p']), default=0)
    (sortie / f'{court}.json').write_text(json.dumps({'lieu': site[0] if site else trouve or court, 'latitude': round(cla, 6), 'longitude': round(clo, 6), 'cote': COTE, 'loin': 4, 'metre': round(1 / par_point(z), 4), 'rayon': round(rayon),
                                                      'credit': CREDIT[src], **({'flou': 1} if flou else {}), 'batiments': [{k: b[k] for k in ('h', 'p', 't', 'n') if b[k]} for _, b in garder]}, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
    credits = sortie / 'CREDITS.txt'
    deja = set(credits.read_text(encoding='utf-8').splitlines()) if credits.exists() else set()
    credits.write_text('\n'.join(sorted(deja | {CREDIT[src]})) + '\n', encoding='utf-8')
    # l'image de contrôle
    if garder:
        r = min(COTE / 2, rayon * 1.5 + 40)
        c, k = im.convert('RGBA'), 1100 / (2 * r)
        voile = Image.new('RGBA', c.size, (0, 0, 0, 0))
        d = ImageDraw.Draw(voile)
        for i, b in enumerate(G):
            ok = any(n == i + 1 for n, _ in garder)
            d.polygon([tuple(p) for p in b['p']], fill=(255, 200, 40, 120 if ok else 0), outline=(255, 230, 120, 255) if ok else (255, 255, 255, 150))
            for t in b['t']:
                d.polygon([tuple(p) for p in t], fill=(0, 0, 0, 0), outline=(255, 230, 120, 255))
        c = Image.alpha_composite(c, voile).convert('RGB').crop(tuple(round(v) for v in (COTE / 2 - r, COTE / 2 - r, COTE / 2 + r, COTE / 2 + r))).resize((1100, 1100), Image.LANCZOS)
        d = ImageDraw.Draw(c)
        try:
            police = ImageFont.load_default(26)
        except TypeError:
            police = ImageFont.load_default()
        for i, b in enumerate(G):
            x, y = (sum(p[j] for p in b['p']) / len(b['p']) for j in (0, 1))
            d.text(((x - COTE / 2 + r) * k, (y - COTE / 2 + r) * k), str(i + 1), font=police, fill='#ffffff', stroke_width=4, stroke_fill='#000000', anchor='mm')
        c.save(sortie / f'controle-{court}.jpg', quality=86)
    haut = max((b['h'] for _, b in garder), default=0)
    if not sur and not site:
        print(f'ATTENTION : l’IGN ne connaît sous ce nom qu’un quartier, un hameau ou un sommet (à {ville or "?"}), pas un site ni un bâtiment. Vérifie, ou donne la place exacte : --point <latitude>,<longitude>')
    print(f'Lieu : « {site[0] if site else trouve or court} »' + (f' ({site[1]})' if site and site[1] else '') + (f', {ville}' if ville else '') + f' : {cla:.5f},{clo:.5f}')
    if flou:
        print('ATTENTION : l’État floute ce lieu sur la photo du ciel (prison, base militaire, palais…). Les toits seront en laiton uni ; si la photo ne dit rien à l’écran, montre plutôt une vraie photo de sa façade (outils/medias.py --commons)')
    if tours:
        print(f'{len(tours[:8])} tour{"s" if len(tours) > 1 else ""} ronde{"s" if len(tours) > 1 else ""} (phare, cheminée, éolienne) : hauteur vraie, largeur approchée')
    if garder:
        inconnues = sum(not b['connue'] for _, b in garder)
        print(f'{len(garder)} bâtiment{"s" if len(garder) > 1 else ""} en relief, le plus haut {haut:.0f} m' + (f' ; hauteur inconnue pour {inconnues} (dessinée d’après ses étages, à ne jamais dire dans la vidéo)' if inconnues else ''))
        if any(b.get('n') and b['h'] > 90 for _, b in garder):
            print('ATTENTION : un monument aussi haut sort en blocs simples (la tour Eiffel n’a pas sa dentelle). Si tout le monde connaît sa silhouette, montre plutôt une vraie photo (outils/medias.py --commons)')
        print(f'REGARDE {sortie}/controle-{court}.jpg : le bon lieu ? Un bâtiment de trop : --sans <numéros> ; un seul à montrer : --garder <numéro> ; mauvais endroit : --point <latitude>,<longitude>')
    else:
        print('Aucun bâtiment connu ici : un repère de laiton marquera le lieu (ou son contour écrit à la main : contour={[[x, y], …]}, en points de ' + f'medias/carte/{court}.jpg, {COTE} × {COTE})')
        if src == 'eox':
            print('Photo de satellite (10 m par point) : bonne pour une île, un volcan, une ville, un aéroport ; pour un bâtiment, prends une autre pièce.')
    print(f'Dans plans.tsx : <CarteDuCiel lieu="{court}" nom="…" sous="…" /> ; credit="{CREDIT[src]}"')


if __name__ == '__main__':
    main()
