#!/usr/bin/env python3
"""« Et si c'était chez toi ? » : un endroit célèbre posé à sa vraie taille sur une ville. Une seule commande, avec des noms, gratuite et sans clé :

  python3 outils/poser.py <dossier> "Centrale nucléaire de Tchernobyl" --rayon 30 --sur Paris --lieux Versailles "Aéroport d'Orly" "Disneyland Paris" Prypiat
  python3 outils/poser.py <dossier> "Île de Pâques" --contour --sur Marseille --lieux Cassis Aubagne

  --rayon <km>      une zone ronde (une évacuation, un souffle, un cratère) ; --contour : les vrais bords (une île, un lac, un aéroport, une ville, un pays)
  --sur <ville>     l'endroit où on la pose : son milieu arrive au milieu de la ville
  --lieux …         les lieux connus que la voix cite, près de la ville ou près de l'endroit d'origine : l'outil sait lesquels sont où
  --agrandie <km>   le rayon de la zone quand elle s'agrandit pendant la vidéo (elle doit tenir dans les cartes)

L'outil trouve chaque endroit (Wikipédia, puis l'IGN en France ; ses vrais bords viennent d'OpenStreetMap), fait les cartes en relief des deux
sites, et rend un TABLEAU : la surface, la largeur, la vraie distance de chaque lieu au centre, dedans ou dehors. Lance-le AVANT d'écrire le texte :
ces nombres sont calculés, ce sont eux que la voix dit. Vérifie ce qu'il a trouvé (le nom et la description de chaque endroit) ; s'il s'est
trompé, ou s'il ne trouve pas : "Nom=latitude,longitude" (par exemple "Le bunker=48.8049,2.1204").

Tout va dans <dossier>/medias/carte/ : chez-toi.json (la zone, la ville, les lieux), les cartes, CREDITS.txt (à mettre dans la description).
"""
try: import aide   # « --help » : le mode d’emploi, tout de suite
except ImportError: pass   # sans lui, il ne manque que le mode d’emploi
import difflib
import json
import math
import pathlib
import re
import sys
import time
import unicodedata
import urllib.parse
import urllib.request

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import carte

TERRE = 6371.0088
FICHIER = 'chez-toi.json'
OSM = 'Contours : © les contributeurs d’OpenStreetMap, ODbL'
MOULE = {'plein': 385, 'gros_plan': 1.7}   # le rayon de la zone à l'écran et le plus gros plan de <ChezToi> (moteur/src/formats/cheztoi.tsx)


def simple(x): return ''.join(c for c in unicodedata.normalize('NFD', x.lower()) if c.isalnum() and c.isascii())


MUETS = {}   # les services qui ne répondent plus : on ne les redemande pas, on passe au suivant


def demander(url, **p):
    """la réponse d'un service gratuit, ou None. Un « trop de demandes » attend une fois ce que le service demande (35 secondes au plus)"""
    hote = url.split('/')[2]
    for essai in range(3):
        if MUETS.get(hote, 0) >= 2:
            return None
        try:
            r = urllib.request.Request(url + '?' + urllib.parse.urlencode(p), headers={'User-Agent': 'Clap (cartes de video)'})
            with urllib.request.urlopen(r, timeout=25) as f:
                rep = json.loads(f.read().decode('utf-8'))
            MUETS[hote] = 0
            return rep
        except Exception as e:
            MUETS[hote] = MUETS.get(hote, 0) + (1 if getattr(e, 'code', 0) == 429 else 0.4)
            if MUETS[hote] < 2:
                time.sleep(min(35, int(e.headers.get('Retry-After') or 5) + 1) if getattr(e, 'code', 0) == 429 else 1 + essai)
    return None


def km(a, b):
    """la vraie distance entre deux points (lat, lon), en kilomètres"""
    (la, lo), (lb, lp) = [[math.radians(v) for v in x] for x in (a, b)]
    h = math.sin((lb - la) / 2) ** 2 + math.cos(la) * math.cos(lb) * math.sin((lp - lo) / 2) ** 2
    return 2 * TERRE * math.asin(min(1, math.sqrt(h)))


WIKI = {'action': 'query', 'prop': 'coordinates|description', 'coprimary': 'primary', 'colimit': 'max', 'format': 'json', 'formatversion': 2}


def pages(**p):
    """les pages de Wikipédia qui ont une place sur Terre : [(titre, lat, lon, ce que c'est, rang)]"""
    q = (demander('https://fr.wikipedia.org/w/api.php', **WIKI, **p) or {}).get('query') or {}
    L = []
    for x in q.get('pages') or []:
        c = (x.get('coordinates') or [{}])[0]
        if 'lat' in c and c.get('globe', 'earth') == 'earth':
            L.append((x['title'], c['lat'], c['lon'], x.get('description') or '', x.get('index', 0)))
    return sorted(L, key=lambda x: x[4]), {a['from']: a['to'] for k in ('normalized', 'redirects') for a in q.get(k) or []}


CONNUS = {}   # ce que Wikipédia répond à chaque nom, écrit exactement comme son titre


def connaitre(noms):
    """tous les noms de la vidéo d'un coup : une seule demande à Wikipédia"""
    noms = [n for n in dict.fromkeys(noms) if '=' not in n and n not in CONNUS]
    if not noms:
        return
    L, suite = pages(titles='|'.join(noms), redirects=1)
    for n in noms:
        t = suite.get(n[:1].upper() + n[1:], suite.get(n, n[:1].upper() + n[1:]))
        t = suite.get(t, t)
        CONNUS[n] = [x for x in L if x[0] == t]


def france(lat, lon): return 41.2 < lat < 51.2 and -5.3 < lon < 9.7


def ign(nom):
    import lieu
    try:
        return [(f'{q[1]} ({q[2]})' if q[2] and simple(q[2]) != simple(q[1]) else q[1], q[3][1], q[3][0], 'd’après l’IGN', i) for i, q in enumerate(lieu.trouver(nom)[:15])]
    except Exception:
        return []


def osm(nom, connu=False):
    R = demander('https://nominatim.openstreetmap.org/search', q=nom, format='jsonv2', limit=6, **{'accept-language': 'fr'}) or []
    # une zone administrative qui ne porte pas exactement ce nom (« Zone d'aliénation de la centrale… ») n'est pas l'endroit lui-même : elle passe après tout
    # le reste ; un homonyme que personne ne connaît (un « Meteor Crater » perdu en Australie) aussi, sauf tout près de la carte
    return [(n, float(x['lat']), float(x['lon']), 'd’après OpenStreetMap : ' + x['display_name'][:70], i + (30 if x.get('category') == 'boundary' and simple(n) != simple(nom) else 0) + (0 if connu or x.get('importance', 0) >= .3 else 50))
            for i, x in enumerate(R) for n in [x.get('name') or x['display_name'].split(',')[0]]]


def trouver(nom, pres=(), portee=0):
    """(nom, lat, lon, ce que c'est). `pres` : les endroits (lat, lon) autour desquels on cherche, `portee` : jusqu'où, en kilomètres"""
    m = re.fullmatch(r'(.+?)\s*=\s*(-?\d+(?:\.\d+)?)\s*[,;]\s*(-?\d+(?:\.\d+)?)', nom)
    if m:
        return m[1], float(m[2]), float(m[3]), A_LA_MAIN
    connaitre([nom])
    n, tous = simple(nom), []
    loin = lambda c: bool(pres) and min(km(c[1:3], p) for p in pres) > portee
    def note(c):
        t = simple(re.sub(r'\s*\(.*?\)', '', c[0]))
        return (0 if t == n else .8 if n in t or t in n else 2.4 - 1.6 * difflib.SequenceMatcher(None, n, t).ratio()) + c[4] * .04 + (3 if loin(c) else 0)
    sources = [lambda: [(t, a, b, d, 0) for t, a, b, d, _ in CONNUS[nom]], lambda: pages(generator='search', gsrsearch=nom, gsrlimit=12)[0], lambda: osm(nom, bool(pres))]
    if any(france(*p) for p in pres):
        # tout près, l'IGN connaît tout et répond tout de suite ; de loin, il ne vient qu'en dernier : des hameaux de France s'appellent « Bruxelles » ou « Moscou »
        sources.insert(1 if portee < 300 else 9, lambda: [c for c in ign(nom) if not loin(c)])
    for k, chercher in enumerate(sources):
        tous += [(*c[:4], c[4]) if k else c for c in chercher()]
        bon = min(tous, key=note, default=None)
        if bon and (k == 0 and not loin(bon) or note(bon) < 1.6):
            return nom, bon[1], bon[2], bon[0] + (f', {bon[3]}' if bon[3] else '')
    a_la_main = f'Écris son nom plus précisément, comme sur Wikipédia, ou donne ses coordonnées : "{nom}=latitude,longitude"'
    if MUETS.get('fr.wikipedia.org', 0) >= 2:
        a_la_main = f'Wikipédia refuse de répondre pour l’instant : relance dans deux minutes, ou donne ses coordonnées : "{nom}=latitude,longitude"'
    if not tous:
        raise SystemExit(f'« {nom} » : endroit introuvable. {a_la_main}')
    bon = min(tous, key=note)
    raise SystemExit(f'« {nom} » : trouvé « {bon[0]} » ({bon[3]})' + (f', à {dire(min(km(bon[1:3], p) for p in pres))} de la carte' if loin(bon) else ', ce n’est sans doute pas lui') + f'. {a_la_main}')


def alleger(r, tol):
    """le même contour avec moins de points (Douglas-Peucker), en kilomètres"""
    garde, pile = {0, len(r) - 1}, [(0, len(r) - 1)]
    while pile:
        a, b = pile.pop()
        (ax, ay), (bx, by) = r[a], r[b]
        L, pire, ou = math.hypot(bx - ax, by - ay), 0, -1
        for i in range(a + 1, b):
            x, y = r[i]
            d = abs((bx - ax) * (ay - y) - (ax - x) * (by - ay)) / L if L > 1e-9 else math.hypot(x - ax, y - ay)
            if d > pire:
                pire, ou = d, i
        if pire > tol:
            garde.add(ou)
            pile += [(a, ou), (ou, b)]
    return [r[i] for i in sorted(garde)]


def aire(r): return abs(sum(r[i - 1][0] * r[i][1] - r[i][0] * r[i - 1][1] for i in range(len(r)))) / 2


def dedans(anneaux, x, y):
    """ce point est-il dans la forme ? (le nombre de bords traversés en allant vers l'est)"""
    n = 0
    for r in anneaux:
        for i in range(len(r)):
            (ax, ay), (bx, by) = r[i - 1], r[i]
            n += (ay > y) != (by > y) and x < (bx - ax) * (y - ay) / (by - ay) + ax
    return n % 2 == 1


def bords(polys):
    """des anneaux [[lon, lat]…] → leur milieu (lat, lon), le rayon qui les contient, leur surface, et les mêmes en kilomètres autour du milieu (est, nord)"""
    P = [p for r in polys for p in r]
    ref = P[0][0]
    proche = lambda lo: lo - 360 * round((lo - ref) / 360)
    lo = [proche(p[0]) for p in P]
    c = ((min(p[1] for p in P) + max(p[1] for p in P)) / 2, (min(lo) + max(lo)) / 2)
    if not dedans([[[proche(p[0]), p[1]] for p in r] for r in polys], c[1], c[0]):   # un croissant, un atoll, un L : son milieu tombe à côté, on prend le point de terre le plus au large de ses bords
        G = [(min(lo) + (max(lo) - min(lo)) * i / 24, min(p[1] for p in P) + (max(p[1] for p in P) - min(p[1] for p in P)) * j / 24) for i in range(1, 24) for j in range(1, 24)]
        k = math.cos(math.radians(c[0]))
        G = [g for g in G if dedans([[[proche(p[0]), p[1]] for p in r] for r in polys], *g)]
        if G:
            x, y = max(G, key=lambda g: min(math.hypot((proche(p[0]) - g[0]) * k, p[1] - g[1]) for p in P) - .12 * math.hypot((g[0] - c[1]) * k, g[1] - c[0]))
            c = (y, x)
    n0 = [math.cos(math.radians(c[0])) * math.cos(math.radians(c[1])), math.cos(math.radians(c[0])) * math.sin(math.radians(c[1])), math.sin(math.radians(c[0]))]
    E = [-math.sin(math.radians(c[1])), math.cos(math.radians(c[1])), 0]
    N = [-n0[2] * math.cos(math.radians(c[1])), -n0[2] * math.sin(math.radians(c[1])), math.cos(math.radians(c[0]))]
    def plan(p):   # à la vraie distance du milieu, dans la vraie direction
        a, b = math.radians(p[1]), math.radians(p[0])
        v = (math.cos(a) * math.cos(b), math.cos(a) * math.sin(b), math.sin(a))
        x, y, z = [sum(i * j for i, j in zip(v, w)) for w in (E, N, n0)]
        d, h = math.acos(max(-1, min(1, z))) * TERRE, math.hypot(x, y) or 1
        return [x / h * d, y / h * d]
    L = [[plan(p) for p in r] for r in polys]
    return c, max(math.hypot(*p) for r in L for p in r), sum(aire(r) for r in L), L


A_LA_MAIN = 'coordonnées données à la main'


def autre_nom(nom):
    """le nom anglais d'un endroit, d'après Wikipédia"""
    q = (demander('https://fr.wikipedia.org/w/api.php', action='query', titles=nom, prop='langlinks', lllang='en', redirects=1, format='json', formatversion=2) or {}).get('query') or {}
    return next((x.get('title') or x.get('*') for g in q.get('pages') or [] for x in g.get('langlinks') or []), None)


def contour(nom, la, lo, titre=None):
    """les vrais bords d'un endroit : un pays vient de l'atlas de Clap, le reste d'OpenStreetMap. Rend (anneaux [[lon, lat]…], nom du pays ou None, d'où ça vient)"""
    F, N = carte.fiches()
    cle = N.get(carte.simple(nom))
    if cle:
        return None, F[cle]['nom'], 'l’atlas de Clap'
    def chercher(q):
        """les formes qui portent ce nom, là où se trouve l'endroit ; None quand OpenStreetMap ne répond pas"""
        R = demander('https://nominatim.openstreetmap.org/search', q=q, format='jsonv2', polygon_geojson=1, polygon_threshold=.0004, limit=8, **{'accept-language': 'fr'})
        if R is None:
            raise SystemExit('OpenStreetMap ne répond pas (réseau ?) : relance dans une minute, ou prends --rayon')
        def ici(x):   # un homonyme à l'autre bout du monde n'est pas lui
            a, b, c, d = [float(v) for v in x['boundingbox']]
            m = max(.3, (b - a) * .2)
            return a - m < la < b + m and c - m * 2 < lo < d + m * 2
        return [x for x in R if (x.get('geojson') or {}).get('type') in ('Polygon', 'MultiPolygon') and ici(x)]
    bons = chercher(nom)
    if not bons:   # son nom français n'y est pas : le titre de Wikipédia, puis son nom anglais
        for q in dict.fromkeys([titre, autre_nom(titre or nom)]):
            if q and simple(q) != simple(nom) and not bons:
                time.sleep(1)
                bons = chercher(q)
    if not bons:
        raise SystemExit(f'« {nom} » : OpenStreetMap ne connaît pas ses bords. Écris son nom comme là-bas (en anglais, ou dans la langue du pays), ou prends --rayon')
    # les vrais rivages d'abord (une île, un lac), puis les limites administratives, qui prennent parfois la mer autour
    x = min(bons, key=lambda x: (x.get('category') == 'boundary') + min(3, km((float(x['lat']), float(x['lon'])), (la, lo)) / 150) + bons.index(x) * .05)
    g = x['geojson']
    P = [p[0] for p in ([g['coordinates']] if g['type'] == 'Polygon' else g['coordinates'])]
    return P, None, f'OpenStreetMap ({x.get("display_name", "")[:80]})'


def photo(z, zone):
    """la plus belle photo de cette zone (ouest, est, nord, sud) : l'IGN en France, où la ville se lit bien mieux ; l'USGS aux États-Unis, de tout près ;
    Sentinel-2 partout ailleurs"""
    lo0, lo1, la0, la1 = zone
    P = [(lo0 + (lo1 - lo0) * i / 2, la1 + (la0 - la1) * j / 2) for i in range(3) for j in range(3)]
    for src, des, a, b, c, d in (('ign', 10, -5.3, 9.7, 41.2, 51.2), ('usgs', 14, -125, -66, 24, 49.5)):
        if z >= des and all(a < lo < b and c < la < d for lo, la in P) and sum(pleine(src, 12, *p) for p in P) >= 7 and pleine(src, 12, *P[4]):
            return src
    return 'eox'


def pleine(src, z, lon, lat):
    """y a-t-il une vraie photo ici ? (une case vide est toute blanche ou toute noire)"""
    from PIL import Image
    f = carte.tuile(src, z, int(carte.tx(lon, z)), int(carte.ty(lat, z)))
    if not f:
        return False
    bas, haut = Image.open(f).convert('L').getextrema()
    return haut - bas > 12


def couches_de(nom, lat, lon, e, gros):
    """les cartes d'un site : une fine (assez pour le gros plan), de plus larges pour le départ et l'arrivée, et la région, pour le vol"""
    c, d = math.cos(math.radians(lat)), 180 / math.pi / e
    z = math.ceil(math.log2(2 * math.pi * c * e * gros * .8 / 256) - .35)
    if z < 6:   # un pays entier : la carte du monde de Clap suffit
        return {}
    zone = lambda g, h, b: [lon - g * d / c, lon + g * d / c, min(84, lat + h * d), max(-80, lat - b * d)]
    Z = zone(760, 1480, 860)
    src = photo(z, Z)
    S = {nom: [src, min(z, {'eox': 14, 'ign': 18, 'usgs': 16}[src]), *Z]}
    g, q, n = 2600, z - 2, 0
    while q > 8 or q > 6 and not n:   # de plus en plus large et de moins en moins fine : la caméra peut monter et descendre à la verticale
        S[nom + '-loin' + (str(n + 1) if n else '')] = ['eox', min(q, 11 if n else 13), *zone(g, g * 1.46, g)]
        g, q, n = g * 4, q - 2, n + 1
    if z > 9:
        S[nom + '-large'] = ['eox', 7, lon - 6 / c, lon + 6 / c, min(84, lat + 9), max(-80, lat - 6)]
    return S


def nombre(x):
    """écrit comme on le dit : 0,6 ; 17 ; 2 830 ; 163 000"""
    if x < 10:
        return f'{x:.1f}'.replace('.', ',').replace(',0', '')
    p = 10 ** max(0, len(str(int(x))) - 3)
    return f'{round(x / p) * p:,}'.replace(',', ' ')


def dire(d):
    """une distance, comme elle s'affiche à l'écran : 940 m ; 3,4 km ; 31 km"""
    return f'{round(d * 100) * 10} m' if d < .995 else f'{nombre(d)} km'


def preparer(dossier, zone, ville, rayon=None, suivre=False, lieux=(), agrandie=None):
    sortie = pathlib.Path(dossier) / 'medias' / 'carte'
    connaitre([zone, ville, *lieux])
    z, v = trouver(zone), trouver(ville)
    info = {'zone': {'nom': z[0], 'lat': z[1], 'lon': z[2]}, 'ville': {'nom': v[0], 'lat': v[1], 'lon': v[2]}, 'lieux': {}}
    d_ou = None
    if suivre:
        P, pays, d_ou = contour(z[0], z[1], z[2], None if z[3] == A_LA_MAIN else z[3].split(',')[0])
        if pays:
            f = carte.fiches()[0][carte.fiches()[1][carte.simple(pays)]]
            info['zone'].update(pays=pays, lon=f['c'][0], lat=f['c'][1])
            c = (f['c'][1], f['c'][0])
            rayon = max(km(c, (la, lo)) for la in (f['b'][1], f['b'][3]) for lo in (f['b'][0], f['b'][2])) * .92
            surface = None
        else:
            P.sort(key=lambda r: -aire(r))
            P = [r for r in P if aire(r) > aire(P[0]) * .01][:12]
            c, rayon, surface, L = bords(P)
            L = [alleger(r + [r[0]] if r[0] != r[-1] else r, rayon / 420)[:-1] for r in L]
            info['zone'].update(lat=c[0], lon=c[1], bords=[[[round(x, 4), round(y, 4)] for x, y in r] for r in L if len(r) > 3])
    else:
        surface = 2 * math.pi * TERRE ** 2 * (1 - math.cos(rayon / TERRE))
    info['zone']['rayon'] = round(rayon, 4)
    centres = {'zone': (info['zone']['lat'], info['zone']['lon']), 'ville': (v[1], v[2])}
    print(f'LA ZONE : {z[3] or z[0]} ({z[1]:.4f}, {z[2]:.4f})')
    if surface:
        print(f'  {"son contour vient de " + d_ou + " ; " if d_ou else dire(rayon) + " de rayon ; "}{nombre(surface)} km², {dire(2 * rayon)} de bout en bout')
    print(f'POSÉE SUR : {v[3] or v[0]} ({v[1]:.4f}, {v[2]:.4f}), à {dire(km(centres["zone"], centres["ville"]))} de là')
    grand = max(rayon, agrandie or 0)
    loins = {'zone': grand, 'ville': grand}
    if lieux:
        print('LES LIEUX, à leur vraie distance du centre (c’est ce nombre qui s’affiche : la voix dit le même) :')
    for nom in lieux:
        t = trouver(nom, list(centres.values()), 6 * grand + 40)
        ou = min(centres, key=lambda k: km(centres[k], t[1:3]))
        d = km(centres[ou], t[1:3])
        dedans = d <= rayon if not suivre else dans(info['zone'], centres[ou], t[1:3])
        info['lieux'][t[0]] = {'lat': round(t[1], 6), 'lon': round(t[2], 6), 'km': round(d, 3), 'ou': ou, **({'dedans': dedans} if dedans is not None else {})}
        if d <= 2.4 * grand:
            loins[ou] = max(loins[ou], d * 1.06)
        else:
            print(f'  ! {t[0]} est à {dire(d)}, trop loin pour être vu avec la zone ({dire(rayon)}) : enlève-le, ou ne le dis pas à l’image')
        print(f'  {t[0]} : {dire(d) + " du" if d > .02 else "au"} centre{" de " + (v[0] if ou == "ville" else z[0])}' + ('' if dedans is None else ', DEDANS' if dedans else f', dehors') + f'   [{t[3]}]')
    if agrandie:
        info['zone']['agrandie'] = agrandie
    spec = {}
    for ou in ('ville', 'zone'):
        la, lo = centres[ou]
        spec.update(couches_de(ou, la, lo, MOULE['plein'] / (loins[ou] / TERRE), MOULE['gros_plan']))
    carte.construire(dossier, spec, tolerer=True)
    (sortie / FICHIER).write_text(json.dumps(info, ensure_ascii=False, indent=1), encoding='utf-8')
    if d_ou and 'OpenStreetMap' in d_ou:
        f = sortie / 'CREDITS.txt'
        f.write_text('\n'.join(sorted({*f.read_text(encoding='utf-8').splitlines(), OSM})) + '\n', encoding='utf-8')
    return info


def dans(zone, centre, p):
    """ce lieu est-il dans la forme posée là ? (None pour un pays : le moteur seul a ses côtes)"""
    if 'bords' not in zone:
        return None
    return dedans(zone['bords'], *autour(centre, p))


def pas_prete(code, medias):
    """la vidéo « Et si c'était chez toi ? » que plans.tsx demande (<ChezToi …>) : la carte pas encore faite, les lieux et les images qui lui
    manquent, une phrase chacun"""
    if '<ChezToi' not in code or not medias:
        return []
    M = pathlib.Path(medias)
    cite = lambda mot: list(dict.fromkeys(a or b for a, b in re.findall(mot + r'(?:"([^"]+)"|\'([^\']+)\')', code)))
    noms, f = cite(r'\bnom:\s*'), M / 'carte' / FICHIER
    L = [f'l’image « {x} » n’est pas dans medias/logos/ : python3 outils/autocollant.py photo <fichier> <dossier> --id {x}'
         for x in cite(r'\bimage:\s*') + cite(r'\brepere=\{?\s*') if not (M / 'logos' / f'{x}.png').is_file()]
    if 'donnees=' in code:
        return L
    if not f.is_file():
        return ['la carte n’est pas prête : python3 outils/poser.py <dossier> "<l’endroit>" --rayon <km> (ou --contour) --sur <la ville> --lieux ' + ' '.join(f'"{n}"' for n in noms)] + L
    D = json.loads(f.read_text(encoding='utf-8'))
    connus = [*D['lieux'], D['ville']['nom'], D['zone']['nom']]
    for n in noms:
        if n not in connus:
            p = difflib.get_close_matches(n, connus, 1, .5)
            L.append(f'le lieu « {n} » n’est pas sur la carte : ' + (f'écris « {p[0]} »' if p else 'relance outils/poser.py avec tous les lieux de la vidéo') + f' (la carte connaît : {", ".join(connus)})')
    if re.search(r'\bagrandie=', code) and not D['zone'].get('agrandie'):
        L.append('la zone s’agrandit à l’image, mais de combien ? Relance outils/poser.py avec --agrandie <km>')
    return L


def autour(c, p):
    """p vu de c : [kilomètres vers l'est, vers le nord]"""
    a, b, f = math.radians(p[0]), math.radians(p[1] - c[1]), math.radians(c[0])
    x, y = math.cos(a) * math.sin(b), math.cos(f) * math.sin(a) - math.sin(f) * math.cos(a) * math.cos(b)
    h = math.hypot(x, y) or 1
    d = km(c, p)
    return [x / h * d, y / h * d]


if __name__ == '__main__':
    a, o, cle = sys.argv[1:], {'': []}, ''
    for x in a:
        if x.startswith('--'):
            cle = x[2:]
            o[cle] = []
        else:
            o[cle].append(x)
    faux = [k for k in o if k not in ('', 'rayon', 'contour', 'sur', 'lieux', 'agrandie')]
    if faux or len(o['']) != 2 or not o.get('sur') or ('rayon' in o) == ('contour' in o):
        raise SystemExit((f'option inconnue : --{faux[0]}\n' if faux else '') + __doc__)
    n = lambda k: float(o[k][0].replace(',', '.')) if o.get(k) else None
    preparer(o[''][0], o[''][1], ' '.join(o['sur']), n('rayon'), 'contour' in o, o.get('lieux', []), n('agrandie'))
