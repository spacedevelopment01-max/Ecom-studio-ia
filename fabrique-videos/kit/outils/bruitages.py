#!/usr/bin/env python3
"""Les bruitages de Clap : une banque de sons libres de droits (moteur/public/bruitages/, jamais montrée à l'utilisateur),
rangée par SITUATIONS (« une porte qui claque », « des pièces qui tombent »…). Chaque son a été écouté par deux modèles
d'écoute, et n'est relié à une situation que s'ils sont d'accord (vendeur/situations.py) : on ne choisit jamais un son au
hasard dans une catégorie.

  python3 outils/bruitages.py --situations            -> les situations qui ont des sons : id, ce qu'on voit, type, nombre de sons
  python3 outils/bruitages.py --pour "<ce qu'on voit>" -> les situations les plus proches de ces mots (pour trouver l'id)
  python3 outils/bruitages.py --placer <dossier> [--compte <compte>]
        -> lit <dossier>/bruitages.json, la liste des moments où l'on VOIT quelque chose qui fait du bruit :
             [{"situation": "porte-claque", "sur": "la porte claque"}, {"situation": "pluie", "t": 3.2, "duree": 10}, …]
             "sur" = les mots dits à ce moment (le son tombe au début du premier mot ; "fin": true pour la fin du dernier),
             ou "t" = le temps exact en secondes ; "volume" et "duree" facultatifs (sinon ceux de la situation)
           trouve pour chacun le meilleur son (ceux que la chaîne a le moins entendus d'abord, jamais deux fois le même dans
           une vidéo), le cale, règle son volume selon son type (toujours sous la voix), vérifie qu'il n'y en a ni trop ni
           trop rapprochés, et écrit "sons" dans config.json (les sons de base déjà écrits à la main sont gardés).
Gratuit. Les sons viennent de banques du domaine public (CC0, voir moteur/public/bruitages/LICENCES.txt) ou sont fabriqués par
le calcul ; au montage, chacun est joué un peu plus grave ou plus aigu selon son moment.
"""
import difflib, json, pathlib, random, re, sys, time, unicodedata
RACINE = pathlib.Path(__file__).resolve().parent.parent
BANQUE = RACINE / 'moteur' / 'public' / 'bruitages'
JEUX = ('quiz', 'vraifaux', 'emojis', 'duel', 'preferes')
# les situations qui sont une suite de petits coups : le son est joué n fois, à cet écart (« toc-toc-toc »)
REPETE = {'porte-frappe': (3, 0.3), 'marteau': (3, 0.45)}


def blanc_apres(t, mots, maxi=1.5):
    """si t tombe pendant que la voix parle, le début du premier blanc (au moins 0,25 s sans parole) dans les maxi secondes
    qui suivent ; sinon None. Un bruitage posé sur un mot est couvert par la voix : dans le blanc juste après, il s'entend."""
    M = sorted((float(w['s']), float(w['e'])) for w in mots if 's' in w and 'e' in w)
    if not M: return None
    suivants = [s for s, _ in M[1:]] + [M[-1][1] + 9.0]   # après le dernier mot : un long blanc
    parle = False
    for (s, e), s2 in zip(M, suivants):
        if s - 0.05 <= t <= e + 0.05 or (e <= t <= s2 and s2 - e < 0.25): parle = True; break
    if not parle: return None
    for (s, e), s2 in zip(M, suivants):
        if e >= t - 0.05 and s2 - e >= 0.25:
            return round(e + 0.05, 2) if e + 0.05 - t <= maxi else None
    return None


def lire(f, defaut):
    try: return json.loads(pathlib.Path(f).read_text(encoding='utf-8'))
    except Exception: return defaut


def catalogue(): return lire(BANQUE / 'catalogue.json', [])
def situations(): return lire(BANQUE / 'situations.json', [])


def arg(a, nom, defaut=None):
    return a[a.index(nom) + 1] if nom in a and a.index(nom) + 1 < len(a) else defaut


def simple(t):
    t = unicodedata.normalize('NFKD', str(t)).encode('ascii', 'ignore').decode().lower()
    return re.findall(r'[a-z0-9]+', t)


VIDES = {'un', 'une', 'des', 'de', 'du', 'la', 'le', 'les', 'qui', 'que', 'on', 'l', 'd', 'qu', 'dans', 'sur', 'au', 'a', 'et', 'se', 's'}


def proches(texte, S, n=5):
    """les situations dont les mots ressemblent le plus à ce texte"""
    m = [w for w in simple(texte) if w not in VIDES]
    def note(s):
        cible = [w for w in simple(s['fr'] + ' ' + s['id'].replace('-', ' ')) if w not in VIDES]
        if not m or not cible: return 0
        return sum(max(difflib.SequenceMatcher(None, w, c).ratio() for c in cible) for w in m) / len(m)
    return sorted(S, key=lambda s: -note(s))[:n]


def moment(x, mots):
    """le temps du son : "t", ou le début (la fin avec "fin") des mots "sur" dans la voix (minutage.json)"""
    if isinstance(x.get('t'), (int, float)): return float(x['t'])
    cible = [w for w in simple(x.get('sur', ''))]
    if not cible or not mots: return None
    M = [(simple(w.get('w', '')), w) for w in mots]
    plats = [(s, w) for ws, w in M for s in (ws or [''])]
    for i in range(len(plats)):
        if all(i + k < len(plats) and difflib.SequenceMatcher(None, plats[i + k][0], c).ratio() >= 0.8 for k, c in enumerate(cible)):
            return float(plats[i + len(cible) - 1][1]['e'] if x.get('fin') else plats[i][1]['s'])
    return None


def placer(d, compte=None):
    d = pathlib.Path(d)
    demandes = lire(d / 'bruitages.json', None)
    if not isinstance(demandes, list): print(f'{d}/bruitages.json manque : la liste des moments où l’on voit quelque chose qui fait du bruit.'); sys.exit(1)
    S = {s['id']: s for s in situations()}; C = {x['id']: x for x in catalogue()}
    mots = (lire(d / 'minutage.json', {}) or {}).get('mots') or []
    cfg = lire(d / 'config.json', {}) or {}
    etat = lire(d.parent.parent / 'etat.json', {}) if compte is None else lire(RACINE / 'donnees' / 'comptes' / compte / 'etat.json', {})
    style = ((etat.get('videos') or {}).get(d.name) or {}).get('style') or ''
    compte = compte or d.parent.parent.name
    FU = RACINE / 'donnees' / 'comptes' / compte / 'bruitages.json'
    U = lire(FU, {})
    random.seed(f'{compte}-{d.name}-{time.time()}')
    poses, refus, pris = [], [], set()
    for x in demandes:
        s = S.get(x.get('situation'))
        if not s:
            p = [y['id'] for y in proches(x.get('situation', '') + ' ' + x.get('sur', ''), [y for y in S.values() if y['sons']], 3)]
            refus.append(f"situation inconnue « {x.get('situation')} » (les plus proches : {', '.join(p)})"); continue
        if not s['sons']: refus.append(f"« {s['fr']} » : la banque n’a aucun son sûr pour cette situation, je n’en mets pas"); continue
        t = moment(x, mots)
        if t is None: refus.append(f"« {s['fr']} » : je ne trouve pas les mots « {x.get('sur')} » dans la voix"); continue
        monte = 0.0
        if s['type'] != 'ambiance' and not isinstance(x.get('t'), (int, float)):
            b = blanc_apres(t, mots)
            if b is not None: t = b            # dans le blanc juste après les mots : on l'entend
            elif any(float(w['s']) - 0.05 <= t <= float(w['e']) + 0.05 for w in mots): monte = 0.1   # pas de blanc proche : un peu plus fort
        L = [i for i in s['sons'] if i in C and i not in pris]
        if not L: refus.append(f"« {s['fr']} » : plus de son différent pour cette situation dans cette vidéo"); continue
        # les mieux notés d'abord (l'ordre de la situation), mais ceux que la chaîne a le moins entendus passent devant
        rang = {i: k for k, i in enumerate(s['sons'])}
        L.sort(key=lambda i: (U.get(i, 0), rang[i] // 5, random.random()))
        son = C[L[0]]; pris.add(son['id'])
        vol = min(float(x.get('volume', s['volume'])) + monte, {'discret': 0.3, 'ambiance': 0.3, 'action': 0.45, 'jeu': 0.4, 'fort': 0.5}[s['type']])
        duree = float(x['duree']) if x.get('duree') else (min(30.0, float(s.get('duree', 12))) if s['type'] == 'ambiance' else None)
        poses.append([round(max(0.0, t), 2), son['fichier'], round(vol, 2)] + ([round(duree, 1)] if duree else []) + [s['id'], s['type']])
    # une action qu'on voit n'est jamais retirée : si elle tombe pendant le son d'avant, elle se décale juste après lui (au plus
    # 2 s plus tard, et dans un blanc de la voix si l'un est tout près). Les ambiances (pluie, vent…) ne comptent pas.
    poses.sort(key=lambda p: p[0])
    duree_de = {x['fichier']: float(x.get('duree') or 0.5) for x in C.values()}
    garde, fin_avant = [], -9.0
    for p in poses:
        if p[-1] == 'ambiance': garde.append(p); continue
        voulu = p[0]
        if p[0] < fin_avant:
            t2 = round(fin_avant, 2); b = blanc_apres(t2, mots, maxi=0.6)
            if b is not None and b - t2 <= 0.6: t2 = b
            if t2 - voulu > 2.0: refus.append(f"{p[1]} à {voulu} s : la seconde d’avant est déjà pleine de sons, retiré"); continue
            p[0] = t2
        n, e = REPETE.get(p[-2], (1, 0))
        fin_avant = p[0] + min(1.2, duree_de.get(p[1], 0.5)) + (n - 1) * e + 0.1
        garde.append(p)
    # trop de sons pour la durée : seuls les petits sons discrets partent (les derniers d'abord), jamais une action
    duree_v = float(cfg.get('duree') or (mots[-1]['e'] if mots else 30))
    jeu = style in JEUX; plafond = max(3, int(duree_v / (2 if jeu else 2.5)))
    ponct = [q for q in garde if q[-1] != 'ambiance']
    for q in reversed([q for q in ponct if q[-1] == 'discret']):
        if len([x for x in garde if x[-1] != 'ambiance']) <= plafond: break
        garde.remove(q); refus.append(f"{q[1]} à {q[0]} s : trop de bruitages pour {duree_v:.0f} s, ce petit son est retiré")
    # config.json : les sons de la banque sont remplacés ; les autres (sons de base écrits à la main) restent
    anciens = [s for s in cfg.get('sons') or [] if isinstance(s, list) and len(s) >= 2 and not str(s[1]).startswith('bruitages/')]
    # une suite de coups (« toc-toc-toc ») : le même son répété ; il compte pour un seul bruitage dans les règles ci-dessus
    joues = []
    for p in garde:
        n, e = REPETE.get(p[-2], (1, 0))
        joues += [[round(p[0] + k * e, 2)] + p[1:-2] for k in range(n)]
    cfg['sons'] = sorted(anciens + joues, key=lambda s: float(s[0]))
    (d / 'config.json').write_text(json.dumps(cfg, ensure_ascii=False, indent=1), encoding='utf-8')
    for p in garde:
        i = next((x['id'] for x in C.values() if x['fichier'] == p[1]), None)
        if i: U[i] = U.get(i, 0) + 1
    FU.parent.mkdir(parents=True, exist_ok=True); FU.write_text(json.dumps(U), encoding='utf-8')
    r = {'poses': [{'t': p[0], 'son': p[1], 'volume': p[2], 'situation': p[-2], **({'duree': p[3]} if len(p) > 5 else {}), **({'coups': REPETE[p[-2]][0]} if p[-2] in REPETE else {})} for p in garde], 'refus': refus}
    print(json.dumps(r, ensure_ascii=False, indent=1))
    return r


def main():
    a = sys.argv[1:]
    S = situations()
    if not a: print(__doc__); sys.exit(1)
    if a[0] in ('--situations', '--liste'):
        print(json.dumps([{'id': s['id'], 'on_voit': s['fr'], 'type': s['type'], 'sons': len(s['sons'])} for s in S if s['sons']], ensure_ascii=False, indent=0)); return
    if a[0] == '--pour':
        print(json.dumps([{'id': s['id'], 'on_voit': s['fr'], 'sons': len(s['sons'])} for s in proches(' '.join(a[1:]), S)], ensure_ascii=False, indent=0)); return
    if a[0] == '--placer': placer(a[1], arg(a, '--compte')); return
    if a[0] == '--choisir':
        print('« --choisir » n’existe plus : écris les moments dans bruitages.json, puis « --placer <dossier> » (voir --situations).'); sys.exit(1)
    print(__doc__); sys.exit(1)


if __name__ == '__main__':
    main()
