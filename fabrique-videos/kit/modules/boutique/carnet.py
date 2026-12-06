#!/usr/bin/env python3
"""Le carnet des pubs d'une boutique : pour que 4 pubs par jour ne se ressemblent jamais.

Chaque pub faite pour une boutique y est notée (sa construction, le type de client visé, son accroche, sa voix, sa musique,
son décor, sa première image). Avant d'écrire une nouvelle pub, Clap lit le carnet ; avant de la monter, il la vérifie.

  python3 modules/boutique/carnet.py <dossier du compte> voir <lien ou domaine>
  python3 modules/boutique/carnet.py <dossier du compte> verifier '<json de la pub>'
  python3 modules/boutique/carnet.py <dossier du compte> noter '<json de la pub>'

La pub : {"boutique": lien, "video": id, "construction": une de CONSTRUCTIONS, "client": "le type de client visé",
          "accroche": "la première phrase dite", "mecanisme": une de MECANISMES, "voix": id, "musique": ambiance,
          "decor": "…", "premiere_image": "ce qu'on voit à l'image 0", "date"?: "AAAA-MM-JJ" (aujourd'hui sinon)}

Les règles (verifier, et noter refuse si l'une n'est pas tenue) :
  - jamais deux fois la même accroche pour une boutique, ni une accroche presque pareille ;
  - le même jour : une construction, une voix, un type de client et une façon d'accrocher différents à chaque pub ;
  - sur 7 jours : jamais une pub qui partage 3 choses ou plus avec une autre (construction, client, façon d'accrocher, voix,
    musique, décor), ni la même première image.
Gratuit, rien n'est envoyé à aucun service. Le carnet : <dossier du compte>/boutique/carnet.json.
"""
import datetime, difflib, json, os, pathlib, re, sys, time, unicodedata
from urllib.parse import urlparse

CONSTRUCTIONS = ['presentateur', 'bonhomme', 'demonstration', 'avant_apres', 'raisons', 'chiffre', 'meme', 'scene_client']
MECANISMES = ['question', 'galere', 'promesse', 'chiffre', 'scene', 'mystere', 'defi', 'contre_pied']
TRAITS = ['construction', 'client', 'mecanisme', 'voix', 'musique', 'decor']
NOMS = {'construction': 'la construction', 'client': 'le type de client', 'mecanisme': "la façon d'accrocher", 'voix': 'la voix',
        'musique': 'la musique', 'decor': 'le décor'}


def net(s):
    s = unicodedata.normalize('NFD', str(s or '').lower())
    s = ''.join(c for c in s if unicodedata.category(c) != 'Mn')
    return ' '.join(re.sub(r'[^a-z0-9]+', ' ', s).split())


def domaine(lien):
    lien = str(lien or '').strip()
    d = urlparse(lien if '://' in lien else 'https://' + lien).netloc.lower()
    return d[4:] if d.startswith('www.') else d


def jour(p, aujourdhui):
    return datetime.date.fromisoformat(p.get('date') or aujourdhui)


def chemin(compte):
    return pathlib.Path(compte) / 'boutique' / 'carnet.json'


def lire(compte):
    f = chemin(compte)
    return json.loads(f.read_text(encoding='utf8')) if f.exists() else {'pubs': []}


def verifier(carnet, pub, aujourdhui):
    """la liste des problèmes de cette pub face au carnet (vide = elle ne ressemble à aucune autre)"""
    pb = []
    manque = [k for k in ['boutique', 'video', 'accroche'] + TRAITS + ['premiere_image'] if not str(pub.get(k) or '').strip()]
    if manque:
        pb.append('il manque : ' + ', '.join(manque))
    if pub.get('construction') and pub['construction'] not in CONSTRUCTIONS:
        pb.append(f"construction inconnue « {pub['construction']} » (possibles : {', '.join(CONSTRUCTIONS)})")
    if pub.get('mecanisme') and pub['mecanisme'] not in MECANISMES:
        pb.append(f"façon d'accrocher inconnue « {pub['mecanisme']} » (possibles : {', '.join(MECANISMES)})")
    d, j = domaine(pub.get('boutique')), jour(pub, aujourdhui)
    autres = [p for p in carnet['pubs'] if domaine(p.get('boutique')) == d and p.get('video') != pub.get('video')]
    for p in autres:
        r = difflib.SequenceMatcher(None, net(p.get('accroche')), net(pub.get('accroche'))).ratio()
        if r >= 0.8:
            pb.append(f"accroche déjà dite dans « {p['video']} » ({p.get('date')}) : « {p.get('accroche')} »")
    for p in autres:
        ecart = abs((jour(p, aujourdhui) - j).days)
        if ecart == 0:
            for k in ('construction', 'voix', 'client', 'mecanisme'):
                if net(p.get(k)) and net(p.get(k)) == net(pub.get(k)):
                    pb.append(f"même jour que « {p['video']} » avec {NOMS[k]} « {pub.get(k)} » : prends-en un autre")
        if ecart < 7:
            communs = [k for k in TRAITS if net(p.get(k)) and net(p.get(k)) == net(pub.get(k))]
            if len(communs) >= 3:
                pb.append(f"trop proche de « {p['video']} » ({p.get('date')}) : même " + ', '.join(NOMS[k] for k in communs))
            if net(p.get('premiere_image')) and net(p.get('premiere_image')) == net(pub.get('premiere_image')):
                pb.append(f"même première image que « {p['video']} » ({p.get('date')})")
    return list(dict.fromkeys(pb))


def voir(carnet, lien, aujourdhui):
    """ce qui est déjà pris aujourd'hui, les 7 derniers jours, et ce qui a le plus reposé (à choisir d'abord)"""
    d, j = domaine(lien), datetime.date.fromisoformat(aujourdhui)
    pubs = [p for p in carnet['pubs'] if domaine(p.get('boutique')) == d]
    recentes = [p for p in pubs if 0 <= (j - jour(p, aujourdhui)).days < 7]
    du_jour = [p for p in pubs if jour(p, aujourdhui) == j]
    def repos(liste, k):   # les jamais prises d'abord, puis les plus anciennes
        der = {}
        for p in pubs:
            der[p.get(k)] = max(der.get(p.get(k), ''), p.get('date') or '')
        return sorted(liste, key=lambda x: der.get(x, ''))
    return {
        'boutique': d, 'pubs': len(pubs), 'aujourdhui': len(du_jour),
        'pris_aujourdhui': {k: sorted({p.get(k) for p in du_jour}) for k in ('construction', 'voix', 'client', 'mecanisme')},
        'sept_jours': [{k: p.get(k) for k in ['date', 'video', 'accroche'] + TRAITS} for p in recentes],
        'accroches_deja_dites': [p.get('accroche') for p in pubs],
        'constructions_conseillees': [c for c in repos(CONSTRUCTIONS, 'construction') if c not in {p.get('construction') for p in du_jour}],
        'mecanismes_conseilles': [m for m in repos(MECANISMES, 'mecanisme') if m not in {p.get('mecanisme') for p in du_jour}],
        'voix_recentes': repos(sorted({p.get('voix') for p in recentes}), 'voix'),
        'clients_recents': repos(sorted({p.get('client') for p in recentes}), 'client'),
    }


def noter(compte, pub, aujourdhui):
    f = chemin(compte)
    f.parent.mkdir(parents=True, exist_ok=True)
    verrou = f.with_suffix('.verrou')
    for _ in range(100):   # jusqu'à 3 demandes en même temps : une seule écrit
        try:
            fd = os.open(verrou, os.O_CREAT | os.O_EXCL); os.close(fd); break
        except FileExistsError:
            time.sleep(0.1)
    try:
        carnet = lire(compte)
        pb = verifier(carnet, pub, aujourdhui)
        if pb:
            return pb
        pub = {**pub, 'date': pub.get('date') or aujourdhui, 'boutique': pub['boutique']}
        carnet['pubs'] = [p for p in carnet['pubs'] if not (p.get('video') == pub['video'] and domaine(p.get('boutique')) == domaine(pub['boutique']))] + [pub]
        tmp = f.with_suffix('.tmp'); tmp.write_text(json.dumps(carnet, ensure_ascii=False, indent=1), encoding='utf8'); os.replace(tmp, f)
        return []
    finally:
        try: os.remove(verrou)
        except OSError: pass


if __name__ == '__main__':
    a = sys.argv[1:]
    auj = a[a.index('--aujourdhui') + 1] if '--aujourdhui' in a else datetime.date.today().isoformat()
    if '--aujourdhui' in a:
        i = a.index('--aujourdhui'); a = a[:i] + a[i + 2:]
    if len(a) < 3 or a[1] not in ('voir', 'verifier', 'noter'):
        print(__doc__); sys.exit(1)
    compte, action, arg = a[0], a[1], a[2]
    if action == 'voir':
        print(json.dumps(voir(lire(compte), arg, auj), ensure_ascii=False, indent=1)); sys.exit(0)
    pub = json.loads(arg)
    pb = verifier(lire(compte), pub, auj) if action == 'verifier' else noter(compte, pub, auj)
    print(json.dumps({'ok': not pb, 'problemes': pb}, ensure_ascii=False, indent=1))
    sys.exit(0 if not pb else 2)
