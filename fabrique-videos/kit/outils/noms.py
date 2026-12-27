#!/usr/bin/env python3
"""Un nom de chaîne est-il libre ? (gratuit, sans IA)
  python3 outils/noms.py <pseudo> [<pseudo> …] [--nom "Nom de la chaîne" …]
Pour chaque pseudo : YouTube (youtube.com/@pseudo) et TikTok (tiktok.com/@pseudo) disent s'il existe déjà ; et parmi les
chaînes de cet ordinateur (tous les comptes de Clap, leurs noms et pseudos), s'il est déjà pris. Pour chaque --nom : déjà le
nom d'une chaîne de cet ordinateur ?
Affiche un JSON : {"pseudos": {pseudo: {"youtube": "libre"|"pris"|"inconnu", "tiktok": …, "clap": "libre"|"pris"}},
"noms": {nom: "libre"|"pris"}, "libres": [pseudos libres partout où la réponse est sûre]}.
« inconnu » : la plateforme n'a pas répondu clairement (pas d'internet, page changée) ; vérifie alors par une recherche.
Mode conforme (3.21, le même interrupteur que outils/decortiquer.py) : aucune page de YouTube ni de TikTok n'est ouverte par le
programme ; YouTube répond par son interface officielle si une clé existe (channels, forHandle), TikTok reste « inconnu ».
"""
try: import aide   # « --help » : le mode d’emploi, tout de suite
except ImportError: pass   # sans lui, il ne manque que le mode d’emploi
import json, re, sys, pathlib, unicodedata, urllib.parse, urllib.request, urllib.error

RACINE = pathlib.Path(__file__).resolve().parent.parent
D = RACINE / 'donnees'
NAVIGATEUR = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36'


def simple(t):
    t = unicodedata.normalize('NFKD', str(t or '').lower())
    return re.sub(r'[^a-z0-9]', '', ''.join(c for c in t if not unicodedata.combining(c)))


def page(url):
    r = urllib.request.Request(url, headers={'User-Agent': NAVIGATEUR, 'Accept-Language': 'fr-FR,fr;q=0.9'})
    try:
        with urllib.request.urlopen(r, timeout=15) as x: return x.status, x.read(600000).decode('utf-8', 'replace')
    except urllib.error.HTTPError as e: return e.code, ''
    except Exception: return None, ''


def conforme():
    import os
    if os.environ.get('CLAP_YOUTUBE_CONFORME') == '1': return True
    try: return bool(json.loads((D / 'conformite.json').read_text(encoding='utf-8')).get('youtube_sans_telechargement'))
    except Exception: return False


def youtube_api(p):
    """par l'interface officielle (1 unité du quota gratuit) ; sans clé : « inconnu »"""
    try:
        sys.path.insert(0, str(RACINE / 'outils')); import demande as DM
        cle = DM.cle_youtube()
        if not cle: return 'inconnu'
        r = DM.appeler('https://www.googleapis.com/youtube/v3/channels?part=id&forHandle=' + urllib.parse.quote('@' + p), cle)
        return 'pris' if r.get('items') else 'libre'
    except (Exception, SystemExit): return 'inconnu'


def youtube(p):
    if conforme(): return youtube_api(p)
    code, _ = page(f'https://www.youtube.com/@{p}')
    return 'pris' if code == 200 else 'libre' if code == 404 else 'inconnu'


def tiktok(p):
    if conforme(): return 'inconnu'   # vérifie par une recherche sur le web
    code, b = page(f'https://www.tiktok.com/@{p}')
    if code != 200 or not b: return 'inconnu'
    if re.search(r'"uniqueId":"%s"' % re.escape(p), b, re.I): return 'pris'
    m = re.search(r'"statusCode":(\d+)', b)
    return 'libre' if m and m.group(1) == '10221' else 'inconnu'


def chaines_locales():
    """les noms et pseudos des chaînes de cet ordinateur (noms gardés et noms des comptes)"""
    noms, pseudos = set(), set()
    try: L = json.loads((D / 'comptes.json').read_text(encoding='utf-8')).get('comptes', [])
    except Exception: L = []
    for c in L:
        if c.get('nom') and c.get('nom') != 'Ma chaîne': noms.add(simple(c['nom']))
        try: e = json.loads((D / 'comptes' / c['id'] / 'etat.json').read_text(encoding='utf-8'))
        except Exception: continue
        ch = e.get('chaine') or {}
        if ch.get('nom'): noms.add(simple(ch['nom']))
        if ch.get('pseudo'): pseudos.add(simple(ch['pseudo']))
    noms.discard(''); pseudos.discard('')
    return noms, pseudos


def main():
    a = sys.argv[1:]; P, N = [], []
    if not a or any(x in a for x in ('-h', '--help', '--aide')):
        print(__doc__); return
    while a:
        x = a.pop(0)
        if x == '--nom' and a: N.append(a.pop(0))
        elif x.startswith('-'): print(f'Option inconnue ignorée : {x}', file=sys.stderr)
        else: P.append(x.lstrip('@'))
    noms, pseudos = chaines_locales()
    R = {'pseudos': {}, 'noms': {}}
    for p in P:
        R['pseudos'][p] = {'youtube': youtube(p), 'tiktok': tiktok(p), 'clap': 'pris' if simple(p) in pseudos or simple(p) in noms else 'libre'}
    for n in N: R['noms'][n] = 'pris' if simple(n) in noms else 'libre'
    R['libres'] = [p for p, v in R['pseudos'].items() if v['clap'] == 'libre' and v['youtube'] == 'libre' and v['tiktok'] == 'libre']
    print(json.dumps(R, ensure_ascii=False, indent=1))


if __name__ == '__main__':
    main()
