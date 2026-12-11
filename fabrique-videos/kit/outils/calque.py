#!/usr/bin/env python3
"""Calquer la vidéo qui a déjà marché (recettes/calque.md, depuis 3.17) : gratuit, sans IA.

  python3 outils/calque.py --lire <lien>          lit la vidéo à succès : titre, durée, vues, chapitres, transcription minutée
  python3 outils/calque.py --verifier <dossier>   contrôle <dossier>/calque.json (complet, et jamais plus lent sans reprise)
  python3 outils/calque.py --tableau <dossier>    le tableau côte à côte : leur vidéo et la nôtre, temps fort par temps fort

On copie la construction de la vidéo qui a marché (l'ordre des temps forts, ce qui est gardé pour la fin, le moment où ça
concerne le spectateur, le rythme de l'image), jamais son contenu. Une vidéo de 27 minutes et une de 30 secondes se
comparent en proportion de leur durée.
"""
import json, re, sys, pathlib, urllib.request, urllib.parse, html
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from systeme import lire_texte

ROLES = ('accroche', 'verrou', 'retournement', 'obstacle', 'revelation', 'toi', 'chute')
MOMENTS = ('retournement', 'revelation', 'toi')   # les temps forts comparés en proportion de la durée
LU = ('transcription', 'chapitres', 'resume', 'images', 'page')
MARGE = 0.10   # 10 % de la durée : en dessous, les deux vidéos vont au même pas
NOMS = {'accroche': 'L’accroche', 'verrou': 'Le verrou', 'retournement': 'Le premier retournement', 'obstacle': 'L’obstacle',
        'revelation': 'La révélation', 'toi': 'Ça te concerne', 'chute': 'La chute'}
ENTETES = {'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36',
           'Accept-Language': 'fr-FR,fr;q=0.9,en;q=0.8'}


# ——— lire la vidéo à succès ———
def _get(url, n=8_000_000):
    with urllib.request.urlopen(urllib.request.Request(url, headers=ENTETES), timeout=25) as r:
        return r.read(n).decode('utf-8', 'ignore')

def id_youtube(url):
    m = re.search(r'(?:v=|youtu\.be/|/shorts/|/embed/)([A-Za-z0-9_-]{11})', url)
    return m.group(1) if m else None

def chapitres(description):
    out = []
    for l in (description or '').splitlines():
        m = re.match(r'\s*(?:(\d+):)?(\d{1,2}):(\d{2})\s*[-–—:]?\s*(.+)', l)
        if m: out.append({'t': int(m.group(1) or 0) * 3600 + int(m.group(2)) * 60 + int(m.group(3)), 'quoi': m.group(4).strip()})
    return out if len(out) >= 2 else []

def transcription(pistes):
    if not pistes: return None
    pref = sorted(pistes, key=lambda p: (p.get('kind') == 'asr', p.get('languageCode') not in ('fr', 'en')))
    try:
        d = json.loads(_get(pref[0]['baseUrl'] + '&fmt=json3'))
    except Exception:
        return None
    out = []
    for e in d.get('events') or []:
        t = ''.join(s.get('utf8', '') for s in e.get('segs') or []).replace('\n', ' ').strip()
        if t: out.append({'t': round((e.get('tStartMs') or 0) / 1000, 1), 'texte': t})
    return out or None

def lire(url):
    """Ce qu'on peut lire de la vidéo, sans rien inventer : un champ illisible reste null, et « refus » dit pourquoi."""
    r = {'url': url, 'titre': None, 'duree': None, 'vues': None, 'format': None, 'chapitres': [], 'transcription': None, 'refus': None}
    vid = id_youtube(url)
    try:
        page = _get(f'https://www.youtube.com/watch?v={vid}' if vid else url)
    except Exception as x:
        r['refus'] = f'la page ne s’ouvre pas ({type(x).__name__})'; return r
    if not vid:
        m = re.search(r'<title>(.*?)</title>', page, re.S)
        r['titre'] = html.unescape(m.group(1).strip()) if m else None
        r['refus'] = 'ce n’est pas une vidéo YouTube : lis sa transcription ou son résumé sur le web'
        return r
    m = re.search(r'ytInitialPlayerResponse\s*=\s*(\{.+?\});(?:var |</script>)', page, re.S)
    try: d = json.loads(m.group(1)) if m else {}
    except Exception: d = {}
    v = d.get('videoDetails') or {}
    if not v:
        etat = (d.get('playabilityStatus') or {}).get('status')
        r['refus'] = f'YouTube refuse la lecture ici ({etat or "page sans données"}) : cherche sa transcription ou un résumé minuté sur le web'
        return r
    r['titre'] = v.get('title')
    r['duree'] = int(v['lengthSeconds']) if str(v.get('lengthSeconds', '')).isdigit() else None
    r['vues'] = int(v['viewCount']) if str(v.get('viewCount', '')).isdigit() else None
    if r['duree'] is not None: r['format'] = 'court' if r['duree'] <= 180 else 'long'
    r['chapitres'] = chapitres(v.get('shortDescription'))
    r['transcription'] = transcription(((d.get('captions') or {}).get('playerCaptionsTracklistRenderer') or {}).get('captionTracks'))
    if not r['transcription']: r['refus'] = 'pas de transcription donnée par YouTube : cherche-la sur le web, ou décortique les chapitres et les images'
    return r


# ——— contrôler calque.json ———
def _nombre(x): return isinstance(x, (int, float)) and not isinstance(x, bool)
def _texte(x): return isinstance(x, str) and len(x.strip()) >= 3

def proportion(cote, cle):
    m = cote.get(cle)
    d = cote.get('duree')
    if isinstance(m, dict) and _nombre(m.get('t')) and _nombre(d) and d > 0: return m['t'] / d
    # 3.17 : un temps fort qu'on n'a pas pu dater, mais dont on connaît la place dans le texte (une transcription sans temps)
    if isinstance(m, dict) and _nombre(m.get('part')) and 0 <= m['part'] <= 1: return float(m['part'])
    return None

def verifier(dossier):
    """[{gravite, quoi}] : vide si le calque est complet et que la nôtre ne va nulle part plus lentement que la leur sans
    reprise qui en parle."""
    f = pathlib.Path(dossier) / 'calque.json'
    if not f.exists():
        return [{'gravite': 'a_corriger', 'quoi': 'pas de calque : décortique la vidéo à succès de ce sujet et pose la nôtre à côté (recettes/calque.md, calque.json)'}]
    try: c = json.loads(lire_texte(f))
    except Exception: return [{'gravite': 'a_corriger', 'quoi': 'calque.json n’est pas un JSON lisible'}]
    P = []
    def faute(q): P.append({'gravite': 'a_corriger', 'quoi': 'calque : ' + q})
    p = c.get('preuve') or {}
    if not re.match(r'https?://\S+$', str(p.get('url') or '')): faute('« preuve.url » = le lien de la vidéo décortiquée')
    # 3.18 (vidéo du croissant) : une durée illisible s'écrit null, jamais inventée ; sans elle, les temps forts se comparent
    # par leur place dans le texte (« part »), et le format se lit au lien (/shorts/ = court).
    if 'duree' not in p or not (p['duree'] is None or (_nombre(p['duree']) and p['duree'] > 0)):
        faute('« preuve.duree » = sa durée en secondes, ou null si elle n’a pas pu être lue (jamais une durée inventée)')
    if p.get('format') not in ('court', 'long') and not (p.get('format') is None and '/shorts/' in str(p.get('url') or '')):
        faute('« preuve.format » = "court" (moins de 3 min) ou "long"')
    if p.get('lu') not in LU: faute('« preuve.lu » = ce que tu as vraiment lu (' + ', '.join(LU) + ')')
    leur, notre = c.get('leur') or {}, c.get('notre') or {}
    leur = dict(leur, duree=leur.get('duree') or p.get('duree'))
    if not (_nombre(notre.get('duree')) and notre['duree'] > 0): faute('« notre.duree » = la durée visée de notre vidéo, en secondes')
    for nom, cote, exige_t in (('leur', leur, False), ('notre', notre, True)):
        for k in ('accroche', 'retournement', 'revelation'):
            m = cote.get(k)
            if not isinstance(m, dict) or not _texte(m.get('quoi')): faute(f'« {nom}.{k}.quoi » manque'); continue
            if exige_t and not _nombre(m.get('t')): faute(f'« {nom}.{k}.t » = la seconde où il arrive chez nous')
            if m.get('t') is not None and not _nombre(m.get('t')): faute(f'« {nom}.{k}.t » est un nombre de secondes, ou null s’il n’a pas pu être daté')
            if m.get('part') is not None and not (_nombre(m.get('part')) and 0 <= m['part'] <= 1): faute(f'« {nom}.{k}.part » est sa place dans le texte, de 0 à 1')
        if not _texte(cote.get('derniere_phrase')): faute(f'« {nom}.derniere_phrase » manque')
        tf = cote.get('temps_forts')
        if not isinstance(tf, list) or len(tf) < 5: faute(f'« {nom}.temps_forts » : 5 à 12 temps forts, dans l’ordre'); continue
        if any(not isinstance(x, dict) or x.get('role') not in ROLES or not _texte(x.get('quoi')) for x in tf):
            faute(f'« {nom}.temps_forts » : chacun a un rôle ({", ".join(ROLES)}) et ce qui s’y passe')
    for k in ('changements_image', 'silences', 'musique'):
        if not _texte(notre.get(k)): faute(f'« notre.{k} » manque')
    a = (notre.get('accroche') or {}).get('t')
    if _nombre(a) and a > 0.5: faute('chez nous, l’accroche commence à l’image 0')
    reprises = c.get('reprises')
    if not isinstance(reprises, list): faute('« reprises » = la liste de ce que nous reprenons de leur construction ([] s’il n’y a rien)'); reprises = []
    if not reprises and not _texte(c.get('remarque')): faute('aucune reprise : dis dans « remarque » pourquoi la nôtre est déjà plus rapide, plus surprenante et plus osée')
    repris = {str(r.get('temps_fort')) for r in reprises if isinstance(r, dict) and _texte(r.get('apres'))}
    for k in MOMENTS:
        pl, pn = proportion(leur, k), proportion(notre, k)
        if pl is not None and pn is not None and pn > pl + MARGE and k not in repris:
            faute(f'{NOMS[k].lower()} arrive à {pn:.0%} de notre vidéo contre {pl:.0%} de la leur : avance-le, ou écris la reprise qui en parle')
        if k == 'toi' and pl is not None and not isinstance(notre.get('toi'), dict) and 'toi' not in repris:
            faute('leur vidéo parle au spectateur (ce que ça change pour lui), la nôtre jamais : reprends ce moment')
    roles = lambda x: {t.get('role') for t in x.get('temps_forts') or [] if isinstance(t, dict)}
    if 'retournement' in roles(leur) and 'retournement' not in roles(notre) and 'retournement' not in repris:
        faute('leur vidéo a un retournement, la nôtre non : la nôtre est plus prévisible')
    return P


# ——— le tableau côte à côte ———
def _t(cote, k):
    m = cote.get(k) if isinstance(cote.get(k), dict) else None
    if not m: return '—', ''
    t, d = m.get('t'), cote.get('duree')
    if not _nombre(t):
        if _nombre(m.get('part')): return f"vers {m['part']:.0%} du texte", m.get('quoi') or ''
        return 'non daté', m.get('quoi') or ''
    s = f'{int(t // 60)} min {int(t % 60):02d}' if t >= 60 else f'{t:.1f} s'.replace('.', ',')
    return (s + (f' ({t / d:.0%})' if _nombre(d) and d else '')), m.get('quoi') or ''

def tableau(dossier):
    c = json.loads(lire_texte(pathlib.Path(dossier) / 'calque.json'))
    p, leur, notre = c.get('preuve') or {}, dict(c.get('leur') or {}), c.get('notre') or {}
    leur.setdefault('duree', p.get('duree'))
    L = [f"Leur vidéo : {p.get('titre') or p.get('url')} ({p.get('vues') or '?'} vues, {p.get('duree') or '?'} s, lu : {p.get('lu')})",
         f"La nôtre : {notre.get('duree') or '?'} s", '']
    for k in ('accroche', 'retournement', 'revelation', 'toi'):
        (a, qa), (b, qb) = _t(leur, k), _t(notre, k)
        L.append(f'{NOMS[k]}\n  eux  : {a} — {qa}\n  nous : {b} — {qb}')
    for k, n in (('changements_image', 'Changements d’image'), ('silences', 'Silences'), ('musique', 'Musique'), ('derniere_phrase', 'Dernière phrase')):
        L.append(f'{n}\n  eux  : {leur.get(k) or "—"}\n  nous : {notre.get(k) or "—"}')
    if c.get('reprises'):
        L.append('\nCe que nous reprenons de leur construction :')
        for r in c['reprises']: L.append(f"  • {r.get('temps_fort')} : {r.get('avant')} → {r.get('apres')}")
    if c.get('remarque'): L.append('\nRemarque : ' + c['remarque'])
    return '\n'.join(L)


def main():
    a = sys.argv[1:]
    if len(a) == 2 and a[0] == '--lire': print(json.dumps(lire(a[1]), ensure_ascii=False, indent=1)); return
    if len(a) == 2 and a[0] == '--tableau': print(tableau(a[1])); return
    if len(a) == 2 and a[0] == '--verifier':
        P = verifier(a[1])
        print('✅ Le calque est complet' if not P else '⚠️ À corriger')
        for x in P: print(f"  [{x['gravite']}] {x['quoi']}")
        sys.exit(0 if not P else 1)
    print(__doc__); sys.exit(1)

if __name__ == '__main__':
    main()
