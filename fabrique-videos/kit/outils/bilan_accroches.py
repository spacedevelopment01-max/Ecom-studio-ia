#!/usr/bin/env python3
"""Le bilan d'une chaîne : ce qui a gardé le plus de monde (recettes/accroche.md, point 10). Gratuit.

  python3 outils/bilan_accroches.py --compte <compte> [--json] [--ecrire]

Pour chaque vidéo qui a ses résultats (`resultats` : vues, reste = % des gens restés au lieu de faire défiler, fin = %
regardé jusqu'au bout, depart = seconde où ils partent le plus), il range les chiffres :
  - par levier de l'accroche choisie (comme avant) ;
  - par sujet (`categorie`), par angle (`angle`, absent des anciennes vidéos : elles ne comptent pas pour l'angle),
    par durée (le palier `duree`, et la durée réelle quand elle est connue) et par style (`style`).
Pour chaque groupe : le nombre de vidéos, la moyenne de « reste » et de « fin », la médiane de « depart » et des vues.
Un groupe de moins de 2 vidéos ne permet aucune conclusion (c'est écrit). À partir de 3 vidéos notées, il en tire des
règles pour la chaîne, seulement quand l'écart est net (8 points ou plus, au moins 2 vidéos de chaque côté).

  --json    : un objet {leviers, sujets, angles, durees, tranches, styles, regles, nb_videos_notees}
  --ecrire  : range le bilan dans donnees/comptes/<compte>/apprentissage.json = {date, nb_videos_notees, regles, groupes},
              que Clap relit avant de proposer des idées et d'écrire.
Sans résultats, il le dit : les leviers se choisissent alors par la recette.
"""
import json, pathlib, re, sys, time
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import comptes
from systeme import lire_texte, ecrire_json

for f in (sys.stdout, sys.stderr):
    try: f.reconfigure(encoding='utf-8')
    except Exception: pass

KIT = pathlib.Path(__file__).resolve().parent.parent

# Les seuils (voir le rapport) : en dessous, les chiffres disent du hasard, pas une règle.
MIN_NOTEES = 3     # vidéos notées sur la chaîne avant d'écrire la moindre règle
MIN_GROUPE = 2     # vidéos (avec ce chiffre) dans un groupe pour qu'il compte dans une comparaison
ECART = 8          # points d'écart (de « reste », sinon de « fin ») entre le meilleur et le moins bon groupe

PALIERS = ['tres_courte', 'courte', 'moyenne', 'longue', 'min3', 'min4', 'min5']
NOM_PALIER = {'tres_courte': 'très courtes (15 à 25 s)', 'courte': 'courtes (20 à 35 s)', 'moyenne': 'moyennes (45 à 75 s)',
              'longue': 'longues (1 min 30 à 2 min)', 'min3': 'de 2 à 3 min', 'min4': 'de 3 à 4 min', 'min5': 'de 4 à 5 min'}
TRANCHES = [(0, 20, 'moins_20', 'de moins de 20 s'), (20, 35, '20_35', 'de 20 à 35 s'), (35, 60, '35_60', 'de 35 à 60 s'),
            (60, 120, '1_2min', 'de 1 à 2 min'), (120, 180, '2_3min', 'de 2 à 3 min'), (180, 10 ** 9, 'plus_3min', 'de plus de 3 min')]
NOM_LEVIER = {'curiosite': 'curiosité', 'orgueil': 'orgueil', 'toi': 'toi', 'renversement': 'renversement',
              'impossible': 'impossible', 'enjeu': 'enjeu', 'fin_dabord': 'la fin d’abord', 'frisson': 'frisson', 'rire': 'rire',
              'camp': 'choisir son camp', 'vertige': 'vertige', 'satisfaction': 'satisfaction', 'alerte': 'la mise en garde'}

def nombre(x):
    m = re.search(r'\d+(?:[.,]\d+)?', str(x if x is not None else ''))
    return float(m.group(0).replace(',', '.')) if m else None

def vues_de(x):
    """« 12 400 », « 12,4 k », « 1,2 M », « 3 millions » -> un nombre de vues"""
    if isinstance(x, (int, float)): return float(x)
    s = str(x if x is not None else '')
    m = re.search(r'(\d[\d\s  ]*(?:[.,]\d+)?)\s*(k|K|M|mille|millions?)?', s)
    if not m: return None
    n = float(re.sub(r'[\s  ]', '', m.group(1)).replace(',', '.'))
    u = (m.group(2) or '').lower()
    return n * (1000 if u in ('k', 'mille') else 1_000_000 if u.startswith('m') else 1)

def secondes(x):
    """« 3 », « 3 s », « 0:03 » -> 3"""
    m = re.search(r'(\d+):(\d{2})', str(x if x is not None else ''))
    return int(m.group(1)) * 60 + int(m.group(2)) if m else nombre(x)

def moyenne(x): return round(sum(x) / len(x), 1) if x else None
def mediane(x):
    if not x: return None
    s, n = sorted(x), len(x)
    return round(s[n // 2] if n % 2 else (s[n // 2 - 1] + s[n // 2]) / 2, 1)
def sec(x):
    x = round(x, 1)
    return str(int(x)) if x == int(x) else str(x).replace('.', ',')
def pct(x):
    x = round(x, 1)
    return (str(int(x)) if x == int(x) else str(x).replace('.', ',')) + ' %'

def levier_de(v):
    """le levier de l'accroche choisie (champ `levier` de l'accroche, posé depuis 3.12)"""
    A, i = v.get('accroches') or [], v.get('accroche_choisie')
    if isinstance(i, int) and 0 <= i < len(A) and isinstance(A[i], dict): return A[i].get('levier')
    return None

def chiffres(R):
    """les chiffres d'une vidéo notée"""
    return {'reste': nombre(R.get('reste')), 'fin': nombre(R.get('fin')), 'depart': secondes(R.get('depart')),
            'vues': vues_de(R.get('vues'))}

def notee(v):
    R = v.get('resultats')
    return isinstance(R, dict) and any(x is not None for x in chiffres(R).values())

# ——— les noms que le client lit (ceux de la page : app/choix.js) ———
_NOMS = None
def noms_page():
    global _NOMS
    if _NOMS is None:
        _NOMS = {'sujets': {}, 'styles': {}}
        try: js = lire_texte(KIT / 'app' / 'choix.js')
        except Exception: js = ''
        for bloc, var in (('sujets', 'CLAP_SUJETS'), ('styles', 'CLAP_STYLES')):
            i = js.find(f'var {var} = [')
            if i < 0: continue
            j = js.find('\n];', i); j = js.find('];', i) if j < 0 else j
            for m in re.finditer(r"\[\s*'([^']+)'\s*,\s*'[^']*'\s*,\s*'([^']+)'", js[i:j]):
                _NOMS[bloc][m.group(1)] = m.group(2)
    return _NOMS

def nom_sujet(c, e):
    c = str(c)
    if c.startswith('libre:'):
        lid = c[len('libre:'):]
        for s in e.get('sujets_libres') or []:
            if isinstance(s, dict) and str(s.get('id')) == lid and s.get('texte'): return str(s['texte'])
        return 'ton sujet à toi'
    return noms_page()['sujets'].get(c, c)

def nom_style(s): return noms_page()['styles'].get(str(s), str(s))

# ——— la durée réelle d'une vidéo, quand on la connaît ———
def lire_duree(f):
    try: d = json.loads(lire_texte(f)).get('duree')
    except Exception: return None
    return float(d) if isinstance(d, (int, float)) and d > 0 else None

def duree_reelle(vid, v, dossier=None):
    V = v.get('video')
    if isinstance(V, dict) and isinstance(V.get('duree'), (int, float)) and V['duree'] > 0: return float(V['duree'])
    if dossier is None: return None
    d = pathlib.Path(dossier) / 'videos' / vid
    for f in ('verification.json', 'config.json', 'minutage.json'):
        x = lire_duree(d / f)
        if x: return x
    return None

def tranche_de(s):
    for a, b, cle, nom in TRANCHES:
        if a <= s < b: return cle, nom
    return None

# ——— les groupes ———
def grouper(lignes, cle_nom):
    """lignes = [(id, v, chiffres)] ; cle_nom(v) -> (cle, nom) ou None (la vidéo ne compte pas pour ce groupe)"""
    G = {}
    for vid, v, c in lignes:
        k = cle_nom(vid, v)
        if not k: continue
        g = G.setdefault(k[0], {'cle': k[0], 'nom': k[1], 'ids': [], 'reste': [], 'fin': [], 'depart': [], 'vues': [], 'secondes': []})
        g['ids'].append(vid)
        for m in ('reste', 'fin', 'depart', 'vues'):
            if c[m] is not None: g[m].append(c[m])
        if c.get('secondes') is not None: g['secondes'].append(c['secondes'])
    L = []
    for g in G.values():
        n = len(g['ids'])
        x = {'cle': g['cle'], 'nom': g['nom'], 'videos': n, 'ids': g['ids'],
             'reste': moyenne(g['reste']), 'fin': moyenne(g['fin']), 'depart': mediane(g['depart']),
             'vues': mediane(g['vues']), 'notes_reste': len(g['reste']), 'notes_fin': len(g['fin']),
             'partent_avant_5s': sum(1 for d in g['depart'] if d <= 5), 'assez': n >= MIN_GROUPE,
             'avis': None if n >= MIN_GROUPE else '1 seule vidéo : trop peu pour conclure'}
        if g['secondes']: x['secondes'] = mediane(g['secondes'])
        L.append(x)
    L.sort(key=lambda x: (-(x['reste'] if x['reste'] is not None else -1), -(x['fin'] or 0), -x['videos']))
    return L

def leviers_de_etat(e):
    """le bilan par levier, tel qu'il était avant (mêmes champs, même ordre)"""
    par = {}
    for vid, v in (e.get('videos') or {}).items():
        R, lv = v.get('resultats') or {}, levier_de(v)
        if not R or not lv: continue
        b = par.setdefault(lv, {'videos': [], 'reste': [], 'fin': [], 'depart_tot': 0})
        b['videos'].append(vid)
        for k in ('reste', 'fin'):
            n = nombre(R.get(k))
            if n is not None: b[k].append(n)
        d = secondes(R.get('depart'))
        if d is not None and d <= 5: b['depart_tot'] += 1
    L = []
    for lv, b in par.items():
        L.append({'levier': lv, 'videos': len(b['videos']), 'reste': moyenne(b['reste']), 'fin': moyenne(b['fin']), 'partent_avant_5s': b['depart_tot']})
    L.sort(key=lambda x: (-(x['reste'] if x['reste'] is not None else -1), -(x['fin'] or 0)))
    return L

# ——— les règles ———
def comparer(groupes):
    """le meilleur et le moins bon groupe, si l'écart est net : (mesure, meilleur, moins bon, écart) ou None"""
    for m in ('reste', 'fin'):
        C = [g for g in groupes if g[f'notes_{m}'] >= MIN_GROUPE and g[m] is not None]
        if len(C) < 2: continue
        haut, bas = max(C, key=lambda g: g[m]), min(C, key=lambda g: g[m])
        if haut[m] - bas[m] >= ECART: return m, haut, bas, round(haut[m] - bas[m], 1)
    return None

def phrase(dim, m, a, b):
    garde = 'gardent' if dim not in ('angles', 'styles') else 'garde'
    quoi = f"{garde} jusqu'au bout" if m == 'fin' else garde
    na, nb = a[f'notes_{m}'], b[f'notes_{m}']
    chiffre = f"{pct(a[m])} des gens contre {pct(b[m])}"
    tail = f", sur {na} vidéos de chaque côté" if na == nb else f", sur {na} vidéos contre {nb}"
    if dim == 'sujets':
        return f"Sur cette chaîne, les vidéos « {a['nom']} » {quoi} {chiffre} pour « {b['nom']} »{tail} : propose-en plus."
    if dim == 'angles':
        return f"Sur cette chaîne, l’angle « {a['nom']} » {quoi} {chiffre} pour « {b['nom']} »{tail} : écris plus souvent sous cet angle."
    if dim == 'styles':
        return f"Sur cette chaîne, le style « {a['nom']} » {quoi} {chiffre} pour « {b['nom']} »{tail} : propose-le plus souvent."
    if dim == 'leviers':
        return (f"Sur cette chaîne, les accroches « {a['nom']} » {quoi} {chiffre} pour « {b['nom']} »{tail} : "
                "sers-t’en plus souvent, sans jamais deux vidéos de suite avec le même levier.")
    # durées (paliers ou tranches réelles) : la plus courte des deux dit s'il faut faire court ou long
    ordre = PALIERS if dim == 'durees' else [t[2] for t in TRANCHES]
    rang = lambda g: ordre.index(g['cle']) if g['cle'] in ordre else -1
    conseil = 'reste court' if rang(a) < rang(b) else 'ose plus long'
    return f"Sur cette chaîne, les vidéos {a['nom']} {quoi} {chiffre} pour les vidéos {b['nom']}{tail} : {conseil}."

def regles_de(groupes, nb):
    if nb < MIN_NOTEES: return []
    R = []
    # les durées : la durée réelle quand on la connaît assez, sinon le palier
    dims = ['sujets', 'angles', 'styles', 'tranches' if comparer(groupes['tranches']) else 'durees', 'leviers']
    for d in dims:
        c = comparer(groupes[d])
        if c: R.append((c[3], phrase(d, c[0], c[1], c[2])))
    R.sort(key=lambda x: -x[0])
    return [p for _, p in R]

# ——— le bilan ———
def bilan_de_etat(e, dossier=None):
    lignes = []
    for vid, v in (e.get('videos') or {}).items():
        if not isinstance(v, dict) or not notee(v): continue
        c = chiffres(v['resultats']); c['secondes'] = duree_reelle(vid, v, dossier)
        lignes.append((vid, v, c))
    def sujet(vid, v):
        c = v.get('categorie')
        return (str(c), nom_sujet(c, e)) if c else None
    def angle(vid, v):
        a = re.sub(r'\s+', ' ', str(v.get('angle') or '')).strip()
        return (a.lower(), a) if a else None
    def palier(vid, v):
        p = v.get('duree') if isinstance(v.get('duree'), str) else None
        return (p, NOM_PALIER.get(p, p)) if p else None
    def style(vid, v):
        s = v.get('style')
        return (str(s), nom_style(s)) if s else None
    def tranche(vid, v):
        s = next((c['secondes'] for i, _, c in lignes if i == vid), None)
        return tranche_de(s) if s else None
    def levier(vid, v):
        lv = levier_de(v)
        return (lv, NOM_LEVIER.get(lv, lv)) if lv else None
    def heure(vid, v):
        h = heure_de(v)
        return (h[0], h[1]) if h else None
    groupes = {'sujets': grouper(lignes, sujet), 'angles': grouper(lignes, angle), 'durees': grouper(lignes, palier),
               'tranches': grouper(lignes, tranche), 'styles': grouper(lignes, style), 'leviers': grouper(lignes, levier),
               'heures': grouper(lignes, heure)}
    nb = len(lignes)
    return {'nb_videos_notees': nb, 'leviers': leviers_de_etat(e), 'sujets': groupes['sujets'], 'angles': groupes['angles'],
            'durees': groupes['durees'], 'tranches': groupes['tranches'], 'styles': groupes['styles'], 'heures': groupes['heures'],
            'chaine': moyenne_chaine(lignes), 'ecarts': ecarts(lignes),
            'regles': regles_de(groupes, nb), '_groupes': groupes}

# 3.17 (audit, élément K) : chaque vidéo comparée à la moyenne de SA chaîne (une vidéo à 60 % sur une chaîne à 50 % a marché ;
# la même sur une chaîne à 75 % a raté), et l'heure de publication rangée comme un groupe de plus.
def heure_de(v):
    """la tranche d'heure de publication : (cle, nom) d'après resultats.heure, sinon la date publiée, sinon l'heure prévue"""
    R = v.get('resultats') if isinstance(v.get('resultats'), dict) else {}
    brut = R.get('heure') or (str(v.get('publiee') or '')[11:16] if 'T' in str(v.get('publiee') or '') else None) \
        or ((v.get('publier') or {}).get('heure') if isinstance(v.get('publier'), dict) else None)
    m = re.search(r'(\d{1,2})\s*[h:]', str(brut or ''))
    if not m: return None
    h = int(m.group(1)) % 24
    for a, b, cle, nom in ((5, 11, 'matin', 'le matin (5 h – 11 h)'), (11, 14, 'midi', 'à midi (11 h – 14 h)'),
                           (14, 18, 'apres_midi', 'l’après-midi (14 h – 18 h)'), (18, 22, 'soir', 'le soir (18 h – 22 h)')):
        if a <= h < b: return (cle, nom)
    return ('nuit', 'la nuit (22 h – 5 h)')

def moyenne_chaine(lignes):
    R = [c['reste'] for _, _, c in lignes if c['reste'] is not None]
    F = [c['fin'] for _, _, c in lignes if c['fin'] is not None]
    V = [c['vues'] for _, _, c in lignes if c['vues'] is not None]
    return {'reste': moyenne(R), 'fin': moyenne(F), 'vues': mediane(V), 'videos': len(lignes)}

def ecarts(lignes):
    """chaque vidéo notée et son écart à la moyenne de la chaîne (en points de « reste », et vues comparées à la médiane),
    de la plus au-dessus à la plus en dessous. Rien avant 3 vidéos notées : une moyenne de 2 ne veut rien dire."""
    if len(lignes) < MIN_NOTEES: return []
    m = moyenne_chaine(lignes)
    out = []
    for vid, v, c in lignes:
        x = {'id': vid, 'titre': v.get('titre') or vid, 'reste': c['reste'], 'vues': c['vues'],
             'ecart_reste': round(c['reste'] - m['reste'], 1) if c['reste'] is not None and m['reste'] is not None else None,
             'fois_vues': round(c['vues'] / m['vues'], 1) if c['vues'] is not None and m['vues'] else None}
        out.append(x)
    out.sort(key=lambda x: (-(x['ecart_reste'] if x['ecart_reste'] is not None else -999), -(x['fois_vues'] or 0)))
    return out

def bilan(compte):
    d = comptes.dossier(compte)
    return bilan_de_etat(json.loads(lire_texte(d / 'etat.json')), d)

def apprentissage(B):
    G = B['_groupes']
    return {'date': time.strftime('%Y-%m-%d'), 'nb_videos_notees': B['nb_videos_notees'], 'regles': B['regles'],
            'chaine': B['chaine'], 'ecarts': B['ecarts'],
            'groupes': {k: G[k] for k in ('sujets', 'angles', 'durees', 'tranches', 'styles', 'leviers', 'heures')}}

def ecrire(dossier, B):
    f = pathlib.Path(dossier) / 'apprentissage.json'
    ecrire_json(f, apprentissage(B))
    return f

# ——— ce que lit l'utilisateur ———
def ligne_groupe(g):
    r = f"{pct(g['reste'])} restent" if g['reste'] is not None else 'reste inconnu'
    f = f", {pct(g['fin'])} jusqu'au bout" if g['fin'] is not None else ''
    d = f", ils partent surtout vers {sec(g['depart'])} s" if g['depart'] is not None else ''
    v = f", {format(int(g['vues']), ',').replace(',', ' ')} vues (médiane)" if g['vues'] is not None else ''
    s = f", environ {sec(g['secondes'])} s en vrai" if g.get('secondes') else ''
    a = f" — {g['avis']}" if g['avis'] else ''
    return f"  {g['nom']} : {g['videos']} vidéo(s), {r}{f}{d}{v}{s}{a}"

def afficher(B):
    L = B['leviers']
    if not L:
        print('Pas encore de résultats rangés avec leur levier sur cette chaîne : choisis les leviers d’après la recette (fiches du style et du sujet), et varie-les.')
    else:
        print('Les leviers de cette chaîne, du plus efficace au moins efficace (moyennes des vidéos notées) :')
        for x in L:
            r = f"{x['reste']} % restent" if x['reste'] is not None else 'reste inconnu'
            f = f", {x['fin']} % jusqu'au bout" if x['fin'] is not None else ''
            p = f", {x['partent_avant_5s']} vidéo(s) où ils partent avant 5 s" if x['partent_avant_5s'] else ''
            print(f"  {x['levier']} : {x['videos']} vidéo(s), {r}{f}{p}")
        print('Garde la variété : jamais deux vidéos de suite avec le même levier, même s’il marche.')
    if not B['nb_videos_notees']: return
    for cle, titre in (('sujets', 'Par sujet'), ('angles', 'Par angle'), ('durees', 'Par durée choisie'),
                       ('tranches', 'Par durée réelle'), ('styles', 'Par style'), ('heures', 'Par heure de publication')):
        if not B[cle]: continue
        print(f"\n{titre} (moyennes, du meilleur au moins bon) :")
        for g in B[cle]: print(ligne_groupe(g))
    if B['ecarts']:
        m = B['chaine']
        print(f"\nPar rapport à la moyenne de la chaîne ({pct(m['reste']) + ' restent' if m['reste'] is not None else 'reste inconnu'}"
              f"{', ' + format(int(m['vues']), ',').replace(',', ' ') + ' vues en médiane' if m['vues'] is not None else ''}) :")
        for x in B['ecarts']:
            r = (f"{'+' if x['ecart_reste'] >= 0 else ''}{sec(x['ecart_reste'])} points" if x['ecart_reste'] is not None else 'reste inconnu')
            v = f", {sec(x['fois_vues'])} fois les vues habituelles" if x['fois_vues'] is not None else ''
            print(f"  {x['titre']} : {r}{v}")
        print('Regarde ce qu’ont en commun les vidéos du haut, et ce qui manque à celles du bas.')
    nb = B['nb_videos_notees']
    print()
    if nb < MIN_NOTEES:
        print(f"{nb} vidéo(s) notée(s) : il en faut {MIN_NOTEES} pour tirer des règles sur cette chaîne. Pour l'instant, suis les recettes.")
    elif not B['regles']:
        print(f"{nb} vidéos notées, mais aucun écart net (au moins {ECART} points, avec {MIN_GROUPE} vidéos de chaque côté) : pas encore de règle, continue de varier.")
    else:
        print(f"Ce que disent les {nb} vidéos notées de cette chaîne :")
        for p in B['regles']: print(f"  - {p}")

def main():
    a = sys.argv[1:]
    if '--compte' not in a: print(__doc__); sys.exit(1)
    compte = a[a.index('--compte') + 1]
    d = comptes.dossier(compte)
    B = bilan_de_etat(json.loads(lire_texte(d / 'etat.json')), d)
    if '--ecrire' in a: f = ecrire(d, B)
    if '--json' in a:
        print(json.dumps({k: v for k, v in B.items() if not k.startswith('_')}, ensure_ascii=False))
        return
    afficher(B)
    if '--ecrire' in a: print(f"\nBilan rangé pour la prochaine fois : {f.name}")

if __name__ == '__main__': main()
