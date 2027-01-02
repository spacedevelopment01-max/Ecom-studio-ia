#!/usr/bin/env python3
"""Lit et modifie l'état d'un compte (donnees/comptes/<id>/etat.json), que la page affiche. Écrit toujours le fichier en entier.
Ajoute --compte <id> (celui de la demande) à chaque commande ; sans lui, c'est le compte ouvert sur la page.

  python3 outils/etat.py voir [<chemin>]                   -> affiche l'état, ou seulement une partie (ex. voir videos.lion)
  python3 outils/etat.py demandes                          -> demandes en attente
  python3 outils/etat.py ecrire <chemin> '<json>'          -> ex. ecrire videos.lion.prix_voix 0.33
                                                              ex. ecrire chaine.noms '[{"nom":"…","raison":"…"}]'
  python3 outils/etat.py video <id> '<json>'               -> crée ou complète la vidéo <id>
  … ecrire <chemin> --fichier <f.json>, video <id> --fichier <f.json> -> la valeur lue dans un fichier (un long JSON)
  python3 outils/etat.py faite <id_demande> ["réponse"]     -> marque une demande comme traitée (avec un mot pour l'utilisateur)
  python3 outils/etat.py travail <id_demande>              -> marque une demande « en cours » (la page affiche « Claude travaille… »)
  python3 outils/etat.py erreur <id_demande> "explication" -> la demande a échoué ; la page affiche l'explication en rouge
  python3 outils/etat.py gout "phrase" [--tous]            -> retient un goût pour ce compte, ou pour tous ses comptes (--tous)
  python3 outils/etat.py langue <en|es|…>                  -> la langue de la chaîne (Clap Pilote) : sa voix, ses sous-titres et ses contrôles la suivent
"""
try: import aide   # « --help » : le mode d’emploi, tout de suite
except ImportError: pass   # sans lui, il ne manque que le mode d’emploi
import json, sys, pathlib, time, os, re, unicodedata
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import comptes
A = sys.argv[1:]
COMPTE = None
if '--compte' in A: i = A.index('--compte'); COMPTE = A[i + 1]; del A[i:i + 2]
TOUS = '--tous' in A
if TOUS: A.remove('--tous')
# 2.89 : un long JSON se range dans un fichier puis se donne avec --fichier (les « $(cat …) » et les guillemets de Windows
# faisaient refuser ou casser la commande) ; le fichier est retiré une fois écrit
FICHIER_VALEUR = None
if '--fichier' in A:
    i = A.index('--fichier'); FICHIER_VALEUR = pathlib.Path(A[i + 1])
    A[i:i + 2] = [FICHIER_VALEUR.read_text(encoding='utf-8-sig').strip()]
F = comptes.dossier(COMPTE) / 'etat.json'
VIDE = {'version_etat': 2, 'chaine': {}, 'idees': [], 'videos': {}, 'ordre_videos': [], 'demandes': []}
def lire():
    return json.loads(comptes.lire_texte(F)) if F.exists() else json.loads(json.dumps(VIDE))
def ecrire(e):
    comptes.ecrire_json(F, e)
def poser(e, chemin, valeur):
    cles = chemin.split('.'); o = e
    for c in cles[:-1]: o = o.setdefault(c, {})
    o[cles[-1]] = valeur
# la longueur maximale des présentations sur chaque réseau (un émoji compte pour 2, comme sur les réseaux)
BIO_MAX = {'youtube': 1000, 'tiktok': 80, 'instagram': 150}
NOM_R = {'youtube': 'YouTube', 'tiktok': 'TikTok', 'instagram': 'Instagram'}
def longueur(s): return len(str(s).encode('utf-16-le')) // 2
def bios_trop_longues(chemin, v):
    """les présentations trop longues dans ce qu'on écrit à `chemin` : [(réseau, longueur)]"""
    cl = chemin.split('.')
    if cl[-1] in BIO_MAX and len(cl) >= 2 and cl[-2] == 'bios': B = {cl[-1]: v}
    elif cl[-1] == 'bios': B = v if isinstance(v, dict) else {}
    elif isinstance(v, dict) and isinstance(v.get('bios'), dict): B = v['bios']
    else: return []
    return [(r, longueur(x)) for r, x in B.items() if r in BIO_MAX and isinstance(x, str) and longueur(x) > BIO_MAX[r]]
# 3.17 : les vidéos de démonstration du site de Clap et ses exemples (recettes/sujets-pris.json). Un sujet de cette liste n'est
# plus interdit (Clap va chercher ce qui a déjà cartonné) : seul est refusé le même sujet DANS LE MÊME STYLE, car tous les
# acheteurs de Clap ont vu ces démonstrations, et ce mélange en ferait une copie.
PRIS = pathlib.Path(__file__).resolve().parent.parent / 'recettes' / 'sujets-pris.json'
def _norm(s):
    s = unicodedata.normalize('NFD', str(s or '')).encode('ascii', 'ignore').decode().lower()
    return ' ' + re.sub(r'[^a-z0-9]+', ' ', s).strip() + ' '
def sujet_pris(texte, style=None):
    """la démonstration de Clap dont ce texte reprend le sujet, ou None (tous les mots d'un des groupes s'y trouvent, chacun au
    début d'un mot). Avec `style` : seulement si la démonstration a ce style (un autre style est une autre vidéo)."""
    try: L = json.loads(PRIS.read_text(encoding='utf-8'))['sujets']
    except Exception: return None
    t = _norm(texte)
    for s in L:
        if style and s.get('styles') and style not in s['styles']: continue
        for g in s.get('mots', []):
            if g and all(' ' + _norm(m).strip() in t for m in g): return s['sujet']   # chaque mot au début d'un mot du texte
    return None
def _items(v):
    """les idées ou entrées de programme contenues dans ce qu'on écrit (les objets qui ont un titre)"""
    out = []
    if isinstance(v, dict):
        if isinstance(v.get('titre'), str): out.append(v)
        for x in v.values():
            if isinstance(x, (list, dict)): out += _items(x)
    elif isinstance(v, list):
        for x in v: out += _items(x)
    return out
def _texte(x): return ' '.join(str(x.get(k) or '') for k in ('titre', 'accroche', 'sujet'))
def deja_la(chemin, e):
    """3.33 : les titres déjà rangés à cet endroit. Écrire de nouveau tout le programme (le prolonger, changer ses heures) n'en refait pas
    des propositions : sans cela, une case remplie par le client lui-même (sans preuve, ou au singulier) faisait refuser l'ensemble."""
    racine = chemin.split('.')[0]
    L = (e.get('bande_annonce') or {}).get('premieres') if racine == 'bande_annonce' else e.get(racine) if racine in ('idees', 'plan') else None
    return {_norm(x['titre']) for x in _items(L or [])}
def propositions_prises(chemin, v, e=None):
    """les propositions de Clap (idées, programme, premières idées de la mise en route) qui refont une démonstration de Clap"""
    if chemin.split('.')[0] not in ('idees', 'plan', 'bande_annonce'): return []
    deja = deja_la(chemin, e or {})
    # une vidéo déjà faite, une idée déjà tournée ou une entrée supprimée n'est plus une proposition : elle reste telle quelle
    return [(x['titre'], s) for x in _items(v) if not (x.get('faite') or x.get('utilisee') or x.get('supprimee') or _norm(x['titre']) in deja)
            for s in [sujet_pris(_texte(x), x.get('style'))] if s]

# 3.17 : la règle absolue du propriétaire : Clap ne propose QUE des sujets qui ont déjà cartonné. Chaque idée, entrée du
# programme et première idée de la mise en route porte sa preuve, prise dans la carte de la demande de la chaîne
# (demande.json, faite par outils/demande.py) : preuve = {"sujet": "<le sujet tel qu'il est dans la carte>",
# "liens": ["<vidéo à succès>", …] (une vidéo à 100 000 vues lues, ou YouTube mesuré : demande.a_une_preuve),
# "pourquoi": "<une phrase : ce qui prouve que ça plaît>", "angle": "<l'angle de cette idée, que les autres n'ont pas pris>"}.
# 3.33 : Claude écrit le programme et les idées en entier, d'après une copie lue quelques minutes plus tôt. Entre-temps, le client a pu
# déplacer, ajouter ou retirer une vidéo, et un autre travail en commencer une (« faite ») : son écriture effaçait tout cela. La liste
# d'aujourd'hui reste donc la base, chaque entrée garde son rang (les demandes la désignent par son rang), et rien ne se perd.
def travail_en_cours(e, *types):
    ici = os.environ.get('CLAP_DEMANDE')
    return any(d.get('type') in types and d.get('statut') == 'en_cours' and (not ici or d.get('id') == ici) for d in e.get('demandes') or [])
def meme_titre(x, y): return bool(_norm(x.get('titre')).strip()) and _norm(x.get('titre')) == _norm(y.get('titre'))
def rejoindre_plan(P, v, ajout):
    """(le programme à écrire, le nombre d'entrées que Claude avait oubliées et qui sont gardées). `ajout` : il ne fait que le prolonger"""
    if not P or not isinstance(v, list) or not all(isinstance(x, dict) for x in list(P) + v): return v, 0
    libres, paires = dict(enumerate(v)), {}
    for test in (lambda i, x, j, y: i == j and _norm(x.get('titre')) == _norm(y.get('titre')), lambda i, x, j, y: meme_titre(x, y),
                 lambda i, x, j, y: i == j and [str(x.get(k)) for k in ('jour', 'heure')] == [str(y.get(k)) for k in ('jour', 'heure')]):
        for i, x in enumerate(P):
            if i in paires: continue
            j = next((j for j, y in libres.items() if test(i, x, j, y)), None)
            if j is not None: paires[i] = libres.pop(j)
    garde = lambda x, y: x if y is None or ajout or x.get('faite') else {**y, **{k: x[k] for k in ('supprimee', 'par', 'place') if k in x}}
    oubliees = 0 if ajout else sum(1 for i, x in enumerate(P) if i not in paires and not x.get('supprimee'))
    return [garde(x, paires.get(i)) for i, x in enumerate(P)] + [y for y in libres.values() if str(y.get('titre') or '').strip()], oubliees
def rejoindre_idees(L, v, effacees):
    """6 idées de plus : celles d'aujourd'hui restent telles quelles, une idée effacée entre-temps ne revient pas"""
    if not isinstance(v, list) or not all(isinstance(x, dict) for x in list(L) + v): return v
    non = {_norm(t) for t in effacees or []}
    return list(L) + [y for y in v if not any((y.get('id') and x.get('id') == y.get('id')) or meme_titre(x, y) for x in L) and _norm(y.get('titre')) not in non]
def demande_du_client(e):
    """3.33 : le travail en cours est un message du client (« ajoute une idée sur ma grand-mère ») : le sujet peut être le sien"""
    return travail_en_cours(e, 'message')
def sans_preuve(chemin, v, e, dossier):
    """les nouvelles propositions de Clap sans preuve valable dans la carte de la demande : [(titre, raison)]"""
    racine = chemin.split('.')[0]
    if racine not in ('idees', 'plan', 'bande_annonce'): return []
    if racine == 'bande_annonce':   # seules les 3 premières idées de la mise en route sont des propositions de sujets
        if 'premieres' in chemin.split('.'): cible = v
        elif isinstance(v, dict) and 'premieres' in v: cible = v['premieres']
        else: return []
    else: cible = v
    anciens = deja_la(chemin, e)
    try:
        import demande
    except Exception: return []   # l'outil manque (installation abîmée) : on n'empêche pas le travail
    out = []
    for x in _items(cible):
        if x.get('utilisee') or x.get('faite') or x.get('supprimee') or _norm(x['titre']) in anciens: continue
        if x.get('par') == 'toi' and demande_du_client(e): continue   # le sujet que le client vient de demander lui-même
        p = x.get('preuve')
        if not isinstance(p, dict) or not str(p.get('sujet') or '').strip():
            out.append((x['titre'], 'pas de preuve (champ « preuve » avec le sujet de la carte de la demande)')); continue
        if not demande.prouve(dossier, p['sujet']):
            out.append((x['titre'], f'« {p["sujet"]} » n’est pas dans la carte de la demande de la chaîne avec une vraie preuve de succès'))
    return out
# 3.17 : chaque première idée de la mise en route montre sa couverture (la page l'affiche) : le fichier doit exister.
def premieres_sans_couverture(chemin, v, dossier):
    """les premières idées de la mise en route sans image de couverture sur le disque : [titres]"""
    if chemin.split('.')[0] != 'bande_annonce': return []
    if 'premieres' in chemin.split('.'): cible = v
    elif isinstance(v, dict) and 'premieres' in v: cible = v['premieres']
    else: return []
    out = []
    for x in _items(cible):
        c = str(x.get('couverture') or '').strip()
        if not c or not (pathlib.Path(dossier) / c).is_file(): out.append(x.get('titre') or x.get('id') or '?')
    return out
MSG_PREUVE = ('Rien n’est écrit : {liste}. Règle du propriétaire : Clap ne propose que des sujets qui ont déjà cartonné. Mesure le '
              'sujet avec python outils/demande.py --compte <compte> --sujets \'["…"]\' --videos \'{{…liens trouvés…}}\', puis donne à '
              'l’idée sa preuve = {{"sujet": "<sujet de la carte>", "liens": [...], "pourquoi": "...", "angle": "..."}}. Un sujet sans '
              'succès prouvé ne se propose jamais : prends-en un autre dans la carte.')

# 3.16 : « De chaque pays » cite plusieurs choses par pays, sans raconter (règle du propriétaire) : le titre d'une idée est au
# pluriel (« Les desserts de Noël de chaque pays », jamais « Le dessert… »), et son accroche cite, sans date ni histoire.
RACONTE = re.compile(r"(?i)\b(1[0-9]{3}|20[0-9]{2})\b|\bdepuis\b|\bsi[eè]cles?\b|\bhivers\b|\bil\s+y\s+a\s+\d|\bautrefois\b|\bjadis\b|"
                     r"\bl[ée]gende\b|\b(serait|seraient|aurait|auraient)\b|\b(invent[ée]e?s?|n[ée]e?s?)\s+(en|par|au|à|a)\b")
def pays_mal_proposes(chemin, v, e=None):
    """les idées « De chaque pays » au singulier, ou dont l'accroche raconte : [(titre, raison)]"""
    if chemin.split('.')[0] not in ('idees', 'plan', 'bande_annonce'): return []
    out, deja = [], deja_la(chemin, e or {})
    def voir(x):
        if isinstance(x, dict):
            if x.get('faite') or x.get('utilisee') or x.get('supprimee') or _norm(x.get('titre')) in deja: return   # déjà tournée, retirée ou déjà là : plus une proposition
            if x.get('style') == 'chaquepays' and isinstance(x.get('titre'), str):
                t = x['titre'].strip()
                if not re.match(r"(?i)^(les|des)\s", t):
                    out.append((t, 'le titre doit être au pluriel (« Les … de chaque pays ») : 2, 3 choses ou plus par pays, jamais une seule'))
                elif RACONTE.search(str(x.get('accroche') or '')):
                    out.append((t, 'l’accroche raconte (date, « depuis », origine) : elle cite juste le premier pays et ses choses'))
            for y in x.values():
                if isinstance(y, (list, dict)): voir(y)
        elif isinstance(x, list):
            for y in x: voir(y)
    voir(v); return out
def accroches_sans_image(vid, accroches, v):
    """2.92 : les accroches dont la première image manque (champ apercu absent, ou fichier introuvable). Chez un client, Clap les
    laissait sans image « quand ce n'était pas possible » : la page montrait des mots à la place. Une vidéo déjà montée, ou une
    vidéo dont le moteur ne peut vraiment pas dessiner (apercu_impossible, avec la raison), n'est pas concernée."""
    if not isinstance(accroches, list) or (v or {}).get('video') or (v or {}).get('apercu_impossible'): return []
    return [i + 1 for i, x in enumerate(accroches) if isinstance(x, dict)
            and not (isinstance(x.get('apercu'), str) and x['apercu'] and (F.parent / x['apercu']).is_file())]
MSG_SANS_IMAGE = ('Rien n’est écrit : l’accroche {n} n’a pas sa première image. Chaque accroche en a une, toujours : apercu = '
                  'videos/{vid}/accroche-<n>.png, faite avec python outils/apercu.py (gratuit). Fais-les toutes, regarde-les, puis recommence. '
                  'Si apercu.py échoue : python outils/moteur.py --reparer, puis réessaie. Seulement si le moteur ne se répare pas, '
                  'écris dans la vidéo "apercu_impossible": "<la raison, en une phrase simple>" (la page la montre au client).')
def _main():
    a = A; e = lire()
    if not a or a[0] == 'voir':
        x = e
        for k in (a[1].split('.') if len(a) > 1 else []):
            x = x[int(k)] if isinstance(x, list) and k.lstrip('-').isdigit() else (x.get(k) if isinstance(x, dict) else None)
        print(json.dumps(x, ensure_ascii=False, indent=1))
    elif a[0] == 'demandes': print(json.dumps([d for d in e['demandes'] if d['statut'] in ('en_attente', 'en_cours')], ensure_ascii=False, indent=1))
    elif a[0] == 'ecrire':
        try: v = json.loads(a[2])
        except json.JSONDecodeError: v = a[2]
        trop = bios_trop_longues(a[1], v)
        if trop:
            print('Rien n’est écrit : ' + ' ; '.join(f'la présentation {NOM_R[r]} fait {n} caractères, {BIO_MAX[r]} au plus' for r, n in trop)
                  + ' (espaces, émojis et hashtags compris, un émoji compte pour 2). Raccourcis-la, puis recommence.'); sys.exit(2)
        m = re.fullmatch(r'videos\.([^.]+)\.accroches', a[1])
        sans = accroches_sans_image(m.group(1), v, e['videos'].get(m.group(1))) if m else []
        if sans: print(MSG_SANS_IMAGE.format(n=', '.join(map(str, sans)), vid=m.group(1))); sys.exit(2)
        pris = propositions_prises(a[1], v, e)
        if pris:
            print('Rien n’est écrit : ' + ' ; '.join(f'« {ti} » refait « {s} », une démonstration de Clap dans le même style (recettes/sujets-pris.json)' for ti, s in pris)
                  + '. Garde le sujet s’il est prouvé, mais dans un autre style, ou prends un autre sujet de la carte, puis recommence.'); sys.exit(2)
        sp = sans_preuve(a[1], v, e, F.parent)
        if sp: print(MSG_PREUVE.format(liste=' ; '.join(f'« {t} » : {r}' for t, r in sp))); sys.exit(2)
        sc = premieres_sans_couverture(a[1], v, F.parent)
        if sc:
            print('Rien n’est écrit : ' + ' ; '.join(f'« {t} » n’a pas sa couverture (couverture = idees/<id>/couverture.png, faite avec outils/apercu.py)' for t in sc)
                  + '. Fais-la, regarde-la, puis recommence.'); sys.exit(2)
        mal = pays_mal_proposes(a[1], v, e)
        if mal:
            print('Rien n’est écrit : ' + ' ; '.join(f'« {ti} » (De chaque pays) : {r}' for ti, r in mal)
                  + ' (recettes/styles/chaquepays.md). Corrige, puis recommence.'); sys.exit(2)
        oubliees = 0
        if a[1] == 'plan': v, oubliees = rejoindre_plan(e.get('plan') or [], v, travail_en_cours(e, 'prolonger_programme'))
        elif a[1] == 'idees' and travail_en_cours(e, 'autres_idees', 'tendances'): v = rejoindre_idees(e.get('idees') or [], v, e.get('idees_effacees'))
        poser(e, a[1], v); ecrire(e)
        print('ok' + (f' ({oubliees} vidéos du programme manquaient dans ta liste : je les ai gardées. Pour en retirer une, laisse-la dans la liste avec "supprimee": true)' if oubliees else ''))
        if FICHIER_VALEUR: FICHIER_VALEUR.unlink(missing_ok=True)
    elif a[0] == 'video':
        nouveau = json.loads(a[2])
        # une vidéo dont Clap a choisi le sujet (sans sujet donné, ou venue du programme) : jamais un sujet déjà pris par Clap
        ici = os.environ.get('CLAP_DEMANDE')
        d0 = next((d for d in e['demandes'] if d.get('statut') == 'en_cours' and d.get('type') == 'nouvelle_video' and (not ici or d.get('id') == ici)), None)
        # la case du programme d'où vient la vidéo. 3.33 : un sujet que le client y a écrit lui-même est son choix, comme dans « Nouvelle
        # prise » : ni preuve, ni refus (avant, « pas de preuve » l'arrêtait à chaque fois)
        P0, i0 = e.get('plan') or [], (d0 or {}).get('plan')
        case = P0[i0] if isinstance(i0, int) and 0 <= i0 < len(P0) and isinstance(P0[i0], dict) else {}
        du_client = case.get('par') == 'toi' and str(case.get('titre') or '').strip()
        if a[1] not in e['videos'] and d0 and not du_client and (d0.get('choisi_par_clap') or i0 is not None) and isinstance(nouveau, dict):
            s = sujet_pris(' '.join(str(nouveau.get(k) or '') for k in ('titre', 'accroche')), nouveau.get('style'))
            if s:
                print(f'Rien n’est écrit : ce sujet dans ce style refait « {s} », une démonstration de Clap que tous ses acheteurs ont '
                      'vue (recettes/sujets-pris.json). Prends un autre style ou un autre sujet de la carte, puis recommence.'); sys.exit(2)
            sp = sans_preuve('idees', [nouveau], e, F.parent) if not d0.get('idee') else []
            if sp: print(MSG_PREUVE.format(liste=' ; '.join(f'« {t} » : {r}' for t, r in sp))); sys.exit(2)
        if isinstance(nouveau, dict) and 'accroches' in nouveau:
            sans = accroches_sans_image(a[1], nouveau['accroches'], {**e['videos'].get(a[1], {}), **nouveau})
            if sans: print(MSG_SANS_IMAGE.format(n=', '.join(map(str, sans)), vid=a[1])); sys.exit(2)
        if a[1] not in e['videos'] and not comptes.id_valide(a[1]):
            print(f'Rien n’est écrit : « {a[1]} » ne peut pas servir de nom de dossier (lettres minuscules sans accent, chiffres, tirets, '
                  '60 signes au plus, jamais con, nul, aux, prn, com1… que Windows refuse). Choisis un autre id court, ex. cochon-falaise.'); sys.exit(2)
        # 3.37 : une demande nouvelle_video fait une seule vidéo. Une série demandée en N parties les créait toutes d'un coup, et Clap en
        # commençait plusieurs avant d'en finir une : les suites ont maintenant chacune leur demande, créée par le serveur
        if d0 and a[1] not in e['videos'] and d0.get('video') and d0['video'] in e['videos'] and d0['video'] != a[1]:
            print(f'Rien n’est écrit : cette demande fait déjà la vidéo « {d0["video"]} », une seule par demande. Pour une série, écris le texte de '
                  'toutes les parties dans series.<id>.parties (recettes/series.md) : Clap crée lui-même la demande de chaque suite.'); sys.exit(2)
        # 3.33 : une vidéo du programme garde l'heure de sa case d'aujourd'hui, pas celle de la demande : la case a pu être déplacée
        # (par le client, ou pour laisser passer une vidéo finie) entre la demande et l'écriture
        if isinstance(nouveau, dict) and 'publier' in nouveau and case.get('faite') in (None, '', a[1]) and case.get('jour') and case.get('heure'):
            nouveau['publier'] = {'jour': case['jour'], 'heure': case['heure']}
        v = e['videos'].setdefault(a[1], {'id': a[1], 'cree': time.strftime('%Y-%m-%d')})
        v.update(nouveau)
        # la demande nouvelle_video en cours porte désormais sur cette vidéo : sa carte montre « J'écris… » sur le plateau
        # (plusieurs vidéos à la fois : CLAP_DEMANDE, donné par le serveur à chaque travail, dit laquelle)
        ici = os.environ.get('CLAP_DEMANDE')
        for d in e['demandes']:
            if ici and d.get('id') != ici: continue
            if d.get('statut') == 'en_cours' and d.get('type') == 'nouvelle_video' and not d.get('video'):
                d['video'] = a[1]
                # une vidéo tournée depuis une case du programme y est rattachée tout de suite : la case n'est jamais refaite
                pl = d.get('plan'); P = e.get('plan') or []
                if isinstance(pl, int) and 0 <= pl < len(P) and not P[pl].get('faite'):
                    P[pl]['faite'] = a[1]
                    if P[pl].get('jour') and P[pl].get('heure'): v.setdefault('publier', {'jour': P[pl]['jour'], 'heure': P[pl]['heure']})
                break
        if a[1] not in e['ordre_videos']:
            # une partie de série se range juste après la partie précédente (la série se lit dans l'ordre)
            se = v.get('serie') or {}
            prec = next((i for i, x in e['videos'].items() if se.get('id') and (x.get('serie') or {}).get('id') == se['id']
                         and (x.get('serie') or {}).get('partie') == (se.get('partie') or 0) - 1 and i in e['ordre_videos']), None)
            if prec: e['ordre_videos'].insert(e['ordre_videos'].index(prec) + 1, a[1])
            else: e['ordre_videos'].insert(0, a[1])
        ecrire(e); print('ok')
        if FICHIER_VALEUR: FICHIER_VALEUR.unlink(missing_ok=True)
    elif a[0] in ('faite', 'travail', 'erreur'):
        for d in e['demandes']:
            if d['id'] == a[1]:
                d['statut'] = {'faite': 'faite', 'travail': 'en_cours', 'erreur': 'erreur'}[a[0]]
                if len(a) > 2: d['reponse'] = a[2]
        ecrire(e); print('ok')
    elif a[0] == 'gout':
        g = (comptes.D if TOUS else F.parent) / 'gouts.md'
        txt = comptes.lire_texte(g) if g.exists() else ("# Les goûts de l'utilisateur, pour tous ses comptes" if TOUS else "# Les goûts de l'utilisateur pour ce compte") + " (Claude les relit avant chaque tâche)\n\n"
        if ('- ' + a[1]) not in txt: g.write_text(txt.rstrip('\n') + '\n- ' + a[1] + '\n', encoding='utf-8')
        print('ok')
    elif a[0] == 'langue':   # 3.33 : rien ne rangeait la langue d'une chaîne : une chaîne en anglais était lue et relue comme du français
        l = (a[1] if len(a) > 1 else '').strip().lower()
        if not re.fullmatch(r'[a-z]{2}', l): print('La langue s’écrit en 2 lettres : fr, en, es, pt, de, it…'); sys.exit(1)
        if l != 'fr' and not (comptes.D.parent / 'app' / 'auto.mjs').exists(): print('Les chaînes dans une autre langue font partie de Clap Pilote : garde le français.'); sys.exit(1)
        f = F.parent / 'reglages.json'; r = {}
        for g in (comptes.D / 'reglages.json', f):
            try: r = {**r, **json.loads(comptes.lire_texte(g))}
            except Exception: pass
        comptes.ecrire_json(f, {**r, 'langue': l}); print('ok')
    else: print(__doc__)


if __name__ == '__main__':
    import systeme
    # jamais deux écritures à la fois (plusieurs vidéos se font en même temps ; le serveur prend le même verrou)
    with systeme.verrou(F): _main()
