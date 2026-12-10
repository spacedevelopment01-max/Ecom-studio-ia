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
"""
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
# les sujets déjà pris par Clap (son site, ses exemples, ses vidéos d'essai : recettes/sujets-pris.json) : jamais proposés
PRIS = pathlib.Path(__file__).resolve().parent.parent / 'recettes' / 'sujets-pris.json'
def _norm(s):
    s = unicodedata.normalize('NFD', str(s or '')).encode('ascii', 'ignore').decode().lower()
    return ' ' + re.sub(r'[^a-z0-9]+', ' ', s).strip() + ' '
def sujet_pris(texte):
    """le sujet déjà pris par Clap dont parle ce texte, ou None (tous les mots d'un des groupes s'y trouvent, chacun au début d'un mot)"""
    try: L = json.loads(PRIS.read_text(encoding='utf-8'))['sujets']
    except Exception: return None
    t = _norm(texte)
    for s in L:
        for g in s.get('mots', []):
            if g and all(' ' + _norm(m).strip() in t for m in g): return s['sujet']   # chaque mot au début d'un mot du texte
    return None
def _propositions(v):
    """les idées ou entrées de programme contenues dans ce qu'on écrit : [(titre, texte à vérifier)]"""
    out = []
    if isinstance(v, dict):
        if isinstance(v.get('titre'), str): out.append((v['titre'], ' '.join(str(v.get(k) or '') for k in ('titre', 'accroche', 'sujet'))))
        for x in v.values():
            if isinstance(x, (list, dict)): out += _propositions(x)
    elif isinstance(v, list):
        for x in v: out += _propositions(x)
    return out
def propositions_prises(chemin, v):
    """les propositions de Clap (idées, programme, premières idées de la mise en route) qui reprennent un sujet déjà pris"""
    if chemin.split('.')[0] not in ('idees', 'plan', 'bande_annonce'): return []
    return [(titre, s) for titre, x in _propositions(v) for s in [sujet_pris(x)] if s]
# 3.16 : « De chaque pays » cite plusieurs choses par pays, sans raconter (règle du propriétaire) : le titre d'une idée est au
# pluriel (« Les desserts de Noël de chaque pays », jamais « Le dessert… »), et son accroche cite, sans date ni histoire.
RACONTE = re.compile(r"(?i)\b(1[0-9]{3}|20[0-9]{2})\b|\bdepuis\b|\bsi[eè]cles?\b|\bhivers\b|\bil\s+y\s+a\s+\d|\bautrefois\b|\bjadis\b|"
                     r"\bl[ée]gende\b|\b(serait|seraient|aurait|auraient)\b|\b(invent[ée]e?s?|n[ée]e?s?)\s+(en|par|au|à|a)\b")
def pays_mal_proposes(chemin, v):
    """les idées « De chaque pays » au singulier, ou dont l'accroche raconte : [(titre, raison)]"""
    if chemin.split('.')[0] not in ('idees', 'plan', 'bande_annonce'): return []
    out = []
    def voir(x):
        if isinstance(x, dict):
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
        pris = propositions_prises(a[1], v)
        if pris:
            print('Rien n’est écrit : ' + ' ; '.join(f'« {ti} » reprend « {s} », une vidéo déjà faite pour Clap (recettes/sujets-pris.json)' for ti, s in pris)
                  + '. Retire-la et trouve un sujet que personne n’a déjà raconté, puis recommence.'); sys.exit(2)
        mal = pays_mal_proposes(a[1], v)
        if mal:
            print('Rien n’est écrit : ' + ' ; '.join(f'« {ti} » (De chaque pays) : {r}' for ti, r in mal)
                  + ' (recettes/styles/chaquepays.md). Corrige, puis recommence.'); sys.exit(2)
        poser(e, a[1], v); ecrire(e); print('ok')
        if FICHIER_VALEUR: FICHIER_VALEUR.unlink(missing_ok=True)
    elif a[0] == 'video':
        nouveau = json.loads(a[2])
        # une vidéo dont Clap a choisi le sujet (sans sujet donné, ou venue du programme) : jamais un sujet déjà pris par Clap
        ici = os.environ.get('CLAP_DEMANDE')
        d0 = next((d for d in e['demandes'] if d.get('statut') == 'en_cours' and d.get('type') == 'nouvelle_video' and (not ici or d.get('id') == ici)), None)
        if a[1] not in e['videos'] and d0 and (d0.get('choisi_par_clap') or d0.get('plan') is not None) and isinstance(nouveau, dict):
            s = sujet_pris(' '.join(str(nouveau.get(k) or '') for k in ('titre', 'accroche')))
            if s:
                print(f'Rien n’est écrit : ce sujet reprend « {s} », une vidéo déjà faite pour Clap (recettes/sujets-pris.json). '
                      'Trouve un sujet que personne n’a déjà raconté, puis recommence.'); sys.exit(2)
        if isinstance(nouveau, dict) and 'accroches' in nouveau:
            sans = accroches_sans_image(a[1], nouveau['accroches'], {**e['videos'].get(a[1], {}), **nouveau})
            if sans: print(MSG_SANS_IMAGE.format(n=', '.join(map(str, sans)), vid=a[1])); sys.exit(2)
        if a[1] not in e['videos'] and not comptes.id_valide(a[1]):
            print(f'Rien n’est écrit : « {a[1]} » ne peut pas servir de nom de dossier (lettres minuscules sans accent, chiffres, tirets, '
                  '60 signes au plus, jamais con, nul, aux, prn, com1… que Windows refuse). Choisis un autre id court, ex. cochon-falaise.'); sys.exit(2)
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
    else: print(__doc__)


if __name__ == '__main__':
    import systeme
    # jamais deux écritures à la fois (plusieurs vidéos se font en même temps ; le serveur prend le même verrou)
    with systeme.verrou(F): _main()
