#!/usr/bin/env python3
"""Les comptes de l'utilisateur (une chaîne = un compte). Chaque compte a son dossier donnees/comptes/<id>/ :
etat.json (ce que la page affiche), gouts.md (goûts de cette chaîne), depenses.json, reglages.json (sa voix), territoire.json,
videos/, statistiques/, voix/. Ce qui est commun à tous les comptes reste dans donnees/ : gouts.md (goûts valables
partout), credits.json (crédits ElevenLabs), reglages.json (réglages de départ d'un nouveau compte).

  python3 outils/comptes.py preparer          -> crée le premier compte, range une ancienne installation et convertit les comptes
                                                 faits avec l'ancien parcours (avant 2.28) au plateau de tournage (sans risque)
                                                 ; en 2.34, les anciennes thématiques-formes deviennent des styles préférés
                                                 ; en 3.17, une chaîne qui tournait sans carte de la demande reçoit, une
                                                 seule fois, la demande « refaire_programme » (sujets prouvés)
  python3 outils/comptes.py migrer <etat.json> -> convertit un seul fichier d'état (essai sur une copie)
  python3 outils/comptes.py liste             -> les comptes et le compte ouvert
  python3 outils/comptes.py creer "Nom"       -> crée un compte et l'ouvre ; affiche son identifiant
  python3 outils/comptes.py choisir <id>      -> ouvre ce compte
  python3 outils/comptes.py dossier [<id>]    -> chemin du dossier du compte (par défaut le compte ouvert)
"""
import json, os, re, shutil, sys, time, unicodedata, pathlib
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from systeme import lire_texte, ecrire_json
D = pathlib.Path(__file__).resolve().parent.parent / 'donnees'
LISTE = D / 'comptes.json'
SOUS = ('videos', 'statistiques', 'voix')

def lire_liste():
    try: return json.loads(lire_texte(LISTE))
    except Exception: return {'actif': None, 'comptes': []}
def ecrire_liste(l): ecrire_json(LISTE, l)
# des noms que Windows refuse pour un dossier ou un fichier, quelle que soit l'extension (une chaîne « Con », une vidéo « nul »)
RESERVES = {'con', 'prn', 'aux', 'nul', *(f'com{i}' for i in range(10)), *(f'lpt{i}' for i in range(10))}
def id_valide(x):
    return bool(re.fullmatch(r'[a-z0-9][a-z0-9_-]{0,59}', str(x or ''))) and str(x).split('.')[0] not in RESERVES

def slug(nom):
    s = unicodedata.normalize('NFKD', nom).encode('ascii', 'ignore').decode().lower()
    s = re.sub(r'[^a-z0-9]+', '-', s).strip('-')[:30] or 'compte'
    return s + '-chaine' if s in RESERVES else s
def dossier(id=None):
    l = lire_liste(); id = id or os.environ.get('BOBINE_COMPTE') or l.get('actif')
    if not id or not any(c['id'] == id for c in l['comptes']):
        sys.exit(f"Compte inconnu : {id!r}. Comptes : {[c['id'] for c in l['comptes']]}")
    return D / 'comptes' / id

# Le territoire du compte : tiré au hasard une fois pour toutes. Deux clients de Clap qui ont les mêmes réglages
# ne chassent pas leurs histoires au même endroit (voir recettes/ecriture.md, partie 4). Depuis 2.35 (50 thématiques), le
# territoire vit À L'INTÉRIEUR des thématiques du compte : ses régions, époques et domaines donnent l'angle (où, quand, par
# quel bout), jamais un sujet à part. Les listes ci-dessous restent valables pour les 50 sujets : un territoire déjà tiré
# n'est jamais retiré (il appartient au compte), et les domaines ajoutés en 2.35 ne servent qu'aux nouveaux comptes.
REGIONS = ['Japon', 'Chine', 'Corée', 'Inde', 'Asie du Sud-Est', 'Australie et Océanie', 'Russie et Sibérie', 'Europe de l’Est',
    'Scandinavie et Islande', 'Îles Britanniques', 'Allemagne et Autriche', 'Italie', 'Espagne et Portugal', 'France des provinces',
    'Paris', 'Grèce et Balkans', 'Empire ottoman et Turquie', 'Moyen-Orient et Perse', 'Égypte et Afrique du Nord',
    'Afrique de l’Ouest', 'Afrique de l’Est', 'Afrique australe', 'Canada et Grand Nord', 'Far West et États-Unis',
    'Mexique et Amérique centrale', 'Caraïbes', 'Amérique du Sud', 'Antarctique et océans']
EPOQUES = ['Préhistoire', 'Antiquité', 'Moyen Âge', 'Renaissance', 'XVIIe et XVIIIe siècles', 'XIXe siècle',
    'Belle Époque (1880-1914)', 'Années 1920 à 1940', 'Années 1950 à 1970', 'Années 1980 et 1990', 'Depuis 2000']
DOMAINES = ['médecine et remèdes', 'inventions et brevets ratés', 'animaux', 'sport et jeux', 'arnaques et escrocs célèbres',
    'cuisine et aliments', 'mode et beauté', 'transports et voyages', 'argent et commerce', 'espace et ciel',
    'records et exploits', 'lois et procès absurdes', 'métiers disparus', 'rois, reines et cours', 'sciences et expériences',
    'musique et spectacles', 'cinéma et télévision', 'explorateurs', 'architecture et villes', 'école et enfance',
    'nature et météo', 'armées et ruses (sans drame)', 'jeux, jouets et loisirs', 'langue et mots', 'objets du quotidien',
    'mythes et croyances', 'fêtes et traditions', 'mers, îles et navigateurs', 'art et artisans', 'usines et fabrication']

def territoire(id):
    """Crée le territoire du compte s'il n'existe pas encore, en évitant ceux des autres comptes de cet ordinateur."""
    f = D / 'comptes' / id / 'territoire.json'
    if f.exists(): return json.loads(lire_texte(f))
    import secrets
    pris = {'regions': set(), 'epoques': set(), 'domaines': set()}
    for g in (D / 'comptes').glob('*/territoire.json'):
        try:
            t = json.loads(lire_texte(g))
            for k in pris: pris[k] |= set(t.get(k, []))
        except Exception: pass
    alea = secrets.SystemRandom()
    def tirer(liste, n, k):
        libres = [x for x in liste if x not in pris[k]]
        return alea.sample(libres if len(libres) >= n else liste, n)
    t = {'graine': secrets.token_hex(6), 'regions': tirer(REGIONS, 4, 'regions'), 'epoques': tirer(EPOQUES, 3, 'epoques'),
         'domaines': tirer(DOMAINES, 4, 'domaines'), 'cree': time.strftime('%Y-%m-%d'),
         'explication': "Tiré au hasard pour ce compte : ses histoires viennent d'abord d'ici (recettes/ecriture.md, partie 4)."}
    f.parent.mkdir(parents=True, exist_ok=True); ecrire_json(f, t); return t

def _nouveau_dossier(nom, l):
    base = slug(nom); id = base; n = 2
    while (D / 'comptes' / id).exists() or any(c['id'] == id for c in l['comptes']): id = f'{base}-{n}'; n += 1
    d = D / 'comptes' / id; d.mkdir(parents=True)
    for s in SOUS: (d / s).mkdir(exist_ok=True)
    if (D / 'reglages.json').exists(): shutil.copy(D / 'reglages.json', d / 'reglages.json')
    territoire(id)
    return id, d

def creer(nom):
    l = lire_liste(); id, d = _nouveau_dossier(nom, l)
    e = json.loads((D / 'etat-depart.json').read_text(encoding='utf-8'))
    # Le kit est déjà vérifié sur cet ordinateur : le nouveau compte n'a pas à le revérifier.
    for c in l['comptes']:
        try:
            k = json.loads(lire_texte(D / 'comptes' / c['id'] / 'etat.json')).get('kit')
            if k and all(k.values()): e['kit'] = k; break
        except Exception: pass
    ecrire_json(d / 'etat.json', e)
    l['comptes'].append({'id': id, 'nom': nom.strip() or 'Ma chaîne', 'cree': time.strftime('%Y-%m-%d')}); l['actif'] = id
    ecrire_liste(l); return id

def reparer_encodage():
    # Les versions 2.2 et avant, sous Windows, écrivaient certains fichiers dans l'ancien format de Windows (les accents
    # devenaient des « ? » sur la page). On les remet en UTF-8, sans rien perdre.
    if not D.exists(): return
    for f in D.rglob('*'):
        if not f.is_file() or f.suffix.lower() not in ('.json', '.md', '.txt') or f.name == 'cle-elevenlabs.txt': continue
        b = f.read_bytes()
        try: b.decode('utf-8')
        except UnicodeDecodeError: f.write_text(b.decode('cp1252', errors='replace'), encoding='utf-8')

# ——— La conversion des comptes faits avec l'ancien parcours (Clap 2.27 et avant) ———
# Avant 2.28 : une mise en route en 5 étapes (« mise_en_route »), et 5 étapes par vidéo (« etape », « histoires »,
# « Je garde »). Depuis 2.28 : la bande-annonce de la chaîne en un écran, et des vidéos qui avancent seules jusqu'à deux
# décisions (la voix, la publication). Rien n'est perdu : chaque vidéo retombe sur la bonne case du plateau, et ce qui
# attendait un clic de l'ancien parcours est confié à Clap (sans rien dépenser : une voix ne se paie qu'après accord).
VERSION_ETAT = 2
SANS_VOIX = ('echappe', 'course', 'illusion', 'decoupe', 'pixels')
ANCIENS_MISE_EN_ROUTE = ('chaine_existe', 'garder_nom', 'autres_noms', 'proposer_voix', 'garder_voix', 'pilote_jour')

def prix_nombre(p):
    """« environ 0,33 € » (ancien format) -> 0.33 ; un nombre reste un nombre."""
    if isinstance(p, (int, float)) and not isinstance(p, bool): return round(float(p), 2)
    m = re.search(r'(\d+(?:[.,]\d+)?)', str(p or ''))
    return round(float(m.group(1).replace(',', '.')), 2) if m else None

def premiere_phrase(t):
    t = re.sub(r'\[[^\]]*\]', ' ', str(t or '')).strip()
    m = re.match(r'(.+?[.!?…])(\s|$)', t, re.S)
    p = (m.group(1) if m else t).strip()
    return p if len(p) <= 220 else p[:217].rstrip() + '…'

def _demande(e, cid, **champs):
    d = {'id': 'm' + format(int(time.time() * 1000), 'x') + format(len(e['demandes']), 'x'), 'statut': 'en_attente',
         'quand': time.strftime('%Y-%m-%dT%H:%M:%S'), 'compte': cid, 'source': 'migration', **champs}
    e['demandes'].append(d); return d

def migrer(e, cid=''):
    """Convertit un état de l'ancien parcours. Renvoie vrai si l'état a changé. Sans effet sur un état déjà converti."""
    if int(e.get('version_etat') or 1) >= VERSION_ETAT: return False
    e.setdefault('demandes', []); e.setdefault('videos', {}); e.setdefault('ordre_videos', []); e.setdefault('idees', [])
    ch = e.setdefault('chaine', {})
    m = e.pop('mise_en_route', None) or {}
    if m.get('kit') and not e.get('kit'): e['kit'] = m['kit']
    try: nom = (ch.get('noms') or [])[ch.get('nom_choisi')]['nom']
    except Exception: nom = None
    if int(m.get('etape') or 1) >= 5 or e['videos'] or e.get('plan'):
        # la chaîne tournait déjà : elle s'ouvre sur le plateau
        e['lancee'] = True
        if nom and not ch.get('nom'): ch['nom'] = nom
    elif ch.get('noms') or e.get('voix_proposees') or ch.get('bios'):
        # la mise en route était commencée : ce qui était déjà proposé remplit la bande-annonce
        noms = list(ch.get('noms') or [])
        i = ch.get('nom_choisi') if isinstance(ch.get('nom_choisi'), int) and ch.get('nom_choisi') < len(noms) else next((k for k, n in enumerate(noms) if n.get('conseille')), 0)
        if noms: noms = [noms[i]] + [n for k, n in enumerate(noms) if k != i]
        voix = [{**v, 'extrait': v.get('extrait')} for v in (e.get('voix_proposees') or [])[:3]]
        e['bande_annonce'] = {'noms': noms[:3], 'nom_choisi': 0, 'bios': ch.get('bios') or {}, 'voix': voix,
                              'voix_choisie': e.get('voix_choisie') or next((v['id'] for v in voix if v.get('conseille')), voix[0]['id'] if voix else None),
                              'premieres': [x for x in e['idees'] if not x.get('utilisee')][:3], 'existe': ch.get('existe'), 'reprise': True}
    sms_voix = e.get('sms_voix') is True
    TRAVAIL = ('choisir_accroche', 'payer_voix', 'monter', 'nouvelle_video')
    # 1. les demandes de l'ancien parcours qui n'ont pas encore été faites
    for d in e['demandes']:
        if d.get('statut') not in ('en_attente', 'en_cours'): continue
        t, v = d.get('type'), e['videos'].get(d.get('video') or '', {})
        if t in ANCIENS_MISE_EN_ROUTE: d['statut'] = 'annulee'; d['reponse'] = 'Remplacée par le nouveau Clap.'; continue
        nouveau = None
        if t == 'garder_histoire': nouveau = {'type': 'choisir_accroche', 'video': d.get('video'), 'index': d.get('index', 0)}
        elif t == 'garder_texte':
            if d.get('voix') is False: nouveau = {'type': 'monter', 'video': d.get('video')}
            else: nouveau = {'type': 'payer_voix', 'video': d.get('video'), 'accroche': v.get('histoire_choisie'), 'prix': prix_nombre(v.get('prix_voix'))}
        elif t in ('garder_voix_video', 'garder_video'): nouveau = {'type': 'monter', 'video': d.get('video')}
        elif t == 'changer':
            nouveau = {'type': 'corriger', 'video': d.get('video'), 'message': d.get('message', ''), 'source': 'controleur'} if d.get('source') == 'controleur' \
                else {'type': 'message', 'video': d.get('video'), 'message': d.get('message', '')}
        elif t == 'plan_30_jours': nouveau = {'type': 'prolonger_programme', 'par_jour': d.get('par_jour', 1)}
        elif t == 'plan_suite': nouveau = {'type': 'prolonger_programme', 'de': d.get('de'), 'a': d.get('a'), 'par_jour': d.get('par_jour', 1)}
        if nouveau:
            for k in ('index', 'voix', 'etape', 'valeur', 'categories', 'ton'): d.pop(k, None)
            d.update({k: x for k, x in nouveau.items()}); d['statut'] = 'en_attente'; d['converti'] = t
    # 2. chaque vidéo retombe sur la bonne case
    for vid, v in e['videos'].items():
        et = int(v.pop('etape', 1) or 1)
        H = v.get('histoires') or []
        if H and not v.get('accroches'):
            v['accroches'] = [{'texte': premiere_phrase(h.get('texte')), 'mecanisme': h.get('ton') or '', 'image': '', 'conseille': bool(h.get('conseille')),
                               'version': h.get('texte') or ''} for h in H]
            if isinstance(v.get('histoire_choisie'), int): v['accroche_choisie'] = v['histoire_choisie']
        if 'prix_voix' in v:
            p = prix_nombre(v['prix_voix'])
            if p is None: v.pop('prix_voix')
            else: v['prix_voix'] = p
        sans = v.get('style') in SANS_VOIX or v.get('sans_voix') is True or (v.get('style') == 'sms' and not sms_voix and et >= 2 and not v.get('voix'))
        if sans and v.get('style') in SANS_VOIX + ('sms',): v['sans_voix'] = True
        # une demande qui fera déjà avancer la vidéo (convertie ci-dessus) : rien à ajouter
        if any(d.get('video') == vid and d.get('statut') == 'en_attente' and d.get('type') in TRAVAIL for d in e['demandes']): continue
        if et == 1 and H and not v.get('texte'):
            i = v.get('histoire_choisie') if isinstance(v.get('histoire_choisie'), int) else next((k for k, h in enumerate(H) if h.get('conseille')), 0)
            _demande(e, cid, type='choisir_accroche', video=vid, index=i)
        elif (et == 2 and sans and not (v.get('video') or {}).get('fichier')) or et == 3 or (et == 4 and not v.get('publication')):
            _demande(e, cid, type='monter', video=vid)
    e['version_etat'] = VERSION_ETAT
    return True

# ——— 2.34 : les thématiques redeviennent des sujets ———
# Quatre anciennes thématiques étaient des formes de vidéo : elles deviennent des styles préférés du compte, sans rien perdre
# (la même table que CLAP_ANCIENNES dans app/choix.js). Les idées et le programme gardent leur style ; leur ancienne
# catégorie, qui n'est plus un sujet, est retirée (et gardée dans « categorie_avant »).
ANCIENNES_CATEGORIES = {'hypnotique': ['illusion', 'echappe'], 'jeux': ['emojis', 'preferes', 'quiz', 'vraifaux'],
                        'duels': ['duel', 'avantapres', 'chiffres'], 'competitions': ['course']}

def migrer_categories(e):
    """Convertit les anciennes thématiques-formes en styles préférés. Renvoie vrai si l'état a changé (sans effet sinon)."""
    change = False
    cats = e.get('categories') if isinstance(e.get('categories'), list) else []
    anciennes = [c for c in cats if c in ANCIENNES_CATEGORIES]
    if anciennes:
        styles = list(e.get('styles') or [])
        for c in anciennes:
            for st in ANCIENNES_CATEGORIES[c]:
                if st not in styles: styles.append(st)
        e['styles'] = styles
        e['categories'] = [c for c in cats if c not in ANCIENNES_CATEGORIES]
        e['categories_avant_2_34'] = sorted(set((e.get('categories_avant_2_34') or []) + anciennes))
        change = True
    # les idées, le programme et les vidéos qui portaient une de ces catégories : le style reste, la catégorie part
    listes = list(e.get('idees') or []) + list(e.get('plan') or []) + list((e.get('videos') or {}).values()) \
        + list((e.get('bande_annonce') or {}).get('premieres') or [])
    for x in listes:
        if isinstance(x, dict) and x.get('categorie') in ANCIENNES_CATEGORIES:
            c = x.pop('categorie'); x['categorie_avant'] = c
            if not x.get('style') and len(ANCIENNES_CATEGORIES[c]) == 1: x['style'] = ANCIENNES_CATEGORIES[c][0]
            change = True
    return change

def migrer_categories_fichier(f):
    f = pathlib.Path(f)
    try: e = json.loads(lire_texte(f))
    except Exception: return False
    if not migrer_categories(e): return False
    sauvegarde = f.with_name('etat-avant-2.34.json')
    if not sauvegarde.exists(): shutil.copy(f, sauvegarde)   # l'ancien état reste à côté, au cas où
    ecrire_json(f, e); return True

def migrer_fichier(f, cid=''):
    f = pathlib.Path(f)
    try: e = json.loads(lire_texte(f))
    except Exception: return False
    if not migrer(e, cid): return False
    sauvegarde = f.with_name('etat-avant-2.28.json')
    if not sauvegarde.exists(): shutil.copy(f, sauvegarde)   # l'ancien état reste à côté, au cas où
    ecrire_json(f, e); return True

# ——— 3.17 : les chaînes d'avant la règle « seulement des sujets qui ont déjà cartonné » ———
# Elles n'ont pas de carte de la demande, et leur programme à venir a été fait avec l'ancienne règle. À la première ouverture
# de la nouvelle version, Clap fait pour chacune la grande recherche de la mise en route et refait les vidéos du programme pas
# encore fabriquées avec des sujets prouvés (demande « refaire_programme », outils/programme.py), une seule fois, sans rien
# demander au client. Le nom, l'identité visuelle, les vidéos et leurs chiffres ne bougent pas.
def programme_a_refaire(e, dossier):
    """vrai pour une chaîne qui tournait déjà, sans carte de la demande, et pas encore passée par là"""
    return bool(e.get('lancee')) and not (pathlib.Path(dossier) / 'demande.json').exists() and not e.get('programme_refait')

def demander_programme_refait(e, cid, dossier):
    """ajoute la demande (une seule fois). Renvoie vrai si l'état a changé."""
    if not programme_a_refaire(e, dossier): return False
    e.setdefault('demandes', [])
    d = _demande(e, cid, type='refaire_programme')
    e['programme_refait'] = {'statut': 'demande', 'demande': d['id'], 'quand': time.strftime('%Y-%m-%d')}
    return True

def programme_refait_fichier(f, cid=''):
    f = pathlib.Path(f)
    try: e = json.loads(lire_texte(f))
    except Exception: return False
    if not demander_programme_refait(e, cid, f.parent): return False
    sauvegarde = f.with_name('etat-avant-3.17.json')
    if not sauvegarde.exists(): shutil.copy(f, sauvegarde)   # l'ancien état reste à côté, au cas où
    ecrire_json(f, e); return True

def preparer():
    reparer_encodage()
    l = lire_liste()
    if l['comptes']:
        for c in l['comptes']:
            for s in SOUS: (D / 'comptes' / c['id'] / s).mkdir(parents=True, exist_ok=True)
            try: territoire(c['id'])
            except Exception: pass
            try: migrer_fichier(D / 'comptes' / c['id'] / 'etat.json', c['id'])
            except Exception as x: print('Conversion impossible pour', c['id'], ':', x, file=sys.stderr)
            try: migrer_categories_fichier(D / 'comptes' / c['id'] / 'etat.json')
            except Exception as x: print('Conversion des thématiques impossible pour', c['id'], ':', x, file=sys.stderr)
            try: programme_refait_fichier(D / 'comptes' / c['id'] / 'etat.json', c['id'])
            except Exception as x: print('Programme à refaire impossible pour', c['id'], ':', x, file=sys.stderr)
        if l.get('actif') not in [c['id'] for c in l['comptes']]: l['actif'] = l['comptes'][0]['id']; ecrire_liste(l)
        return l['actif']
    ancien = D / 'etat.json'
    if not ancien.exists(): return creer('Ma chaîne')
    # Ancienne installation (un seul compte) : tout est rangé dans le premier compte, rien n'est perdu.
    e = json.loads(lire_texte(ancien)); ch = e.get('chaine', {})
    try: nom = ch['noms'][ch['nom_choisi']]['nom']
    except Exception: nom = ch.get('nom') or 'Ma chaîne'
    id, d = _nouveau_dossier(nom, l)
    if (D / 'depenses.json').exists(): shutil.move(str(D / 'depenses.json'), d / 'depenses.json')
    if e.get('credits'): ecrire_json(D / 'credits.json', e['credits'])
    for s in SOUS:
        if (D / s).is_dir():
            for f in (D / s).iterdir():
                if f.name != '.garder': shutil.move(str(f), d / s / f.name)
    shutil.move(str(ancien), d / 'etat.json')
    migrer_fichier(d / 'etat.json', id); migrer_categories_fichier(d / 'etat.json'); programme_refait_fichier(d / 'etat.json', id)
    l['comptes'].append({'id': id, 'nom': nom, 'cree': time.strftime('%Y-%m-%d')}); l['actif'] = id; ecrire_liste(l)
    return id

if __name__ == '__main__':
    a = sys.argv[1:]
    if not a: print(__doc__)
    elif a[0] == 'preparer': print(preparer())
    elif a[0] == 'liste': print(json.dumps(lire_liste(), ensure_ascii=False, indent=1))
    elif a[0] == 'creer': print(creer(a[1] if len(a) > 1 else 'Ma chaîne'))
    elif a[0] == 'choisir':
        l = lire_liste(); dossier(a[1]); l['actif'] = a[1]; ecrire_liste(l); print('ok')
    elif a[0] == 'dossier': print(dossier(a[1] if len(a) > 1 else None))
    elif a[0] == 'migrer':
        f = migrer_fichier(a[1], a[2] if len(a) > 2 else ''); g = migrer_categories_fichier(a[1])
        print('converti' if f or g else 'rien à convertir')
    else: print(__doc__)
