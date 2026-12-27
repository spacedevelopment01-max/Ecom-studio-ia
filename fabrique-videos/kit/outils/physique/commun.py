"""Clap — moteur physique : ce qui sert aux formats calculés (echappe, course, descente, fondhypnotique, decoupe).

- La graine : un nombre qui décide de tout le hasard d'une vidéo. Même graine = même vidéo ; graine nouvelle = vidéo
  nouvelle. `--graine auto --compte <compte>` en prend une jamais utilisée sur ce compte et la note dans
  donnees/comptes/<compte>/physique-faites.json (le registre).
- Le dossier d'une vidéo sans voix : voix_finale.wav (tout le son de la vidéo), minutage.json sans mots, phrases.txt,
  controle.txt, config.json (« musique »: null, « sousTitres »: « aucun »), comme le fait outils/sans_voix.py.
- Les données lues par le moteur vidéo : <dossier>/medias/<nom>.json (et .bin), copiées par outils/rendu.py.
"""
import datetime, hashlib, json, pathlib, re, sys, unicodedata

ICI = pathlib.Path(__file__).resolve().parent
RACINE = ICI.parent.parent
sys.path.append(str(ICI.parent))   # après physique/ : outils/musique.py et outils/controle.py ne doivent pas cacher ceux d’ici
import systeme  # noqa: E402  (outils/systeme.py : FFmpeg, durée…)

FPS = 30


# ---------------- les arguments (sans dépendance) ----------------
def arguments(argv, defauts):
    """« --cle valeur » et « --drapeau » -> dict. Les nombres restent des textes : à convertir par l'appelant."""
    a = dict(defauts); pos = []
    i = 0
    while i < len(argv):
        x = argv[i]
        if x.startswith('--'):
            k = x[2:].replace('-', '_')
            if i + 1 < len(argv) and not argv[i + 1].startswith('--'):
                a[k] = argv[i + 1]; i += 2; continue
            a[k] = True
        else:
            pos.append(x)
        i += 1
    a['_'] = pos
    return a


# ---------------- la graine et le registre du compte ----------------
def dossier_compte(compte):
    return RACINE / 'donnees' / 'comptes' / compte


# ---------------- la durée ----------------
def duree_voulue(a, D):
    """3.33 : la durée choisie par le client vaut aussi pour une vidéo calculée. Avant, une course ou une balle durait de 30 à 58 s
    même pour « 20 à 35 s », et le contrôleur renvoyait la vidéo à corriger. Dans l'ordre : celle de la commande (--duree), celle
    de la vidéo dans l'état, celle de la chaîne, « courte ». Plus long que « moyenne » devient « moyenne » (au-delà, on se lasse).
    -> (palier, payee) ; payee = la chaîne veut être payée par TikTok : une « moyenne » ne fait alors jamais moins de 61 s."""
    D = pathlib.Path(D).resolve(); e = {}
    for f in ([dossier_compte(a['compte']) / 'etat.json'] if a.get('compte') else []) + [D.parent.parent / 'etat.json']:
        try: e = json.loads(f.read_text(encoding='utf-8')); break
        except Exception: continue
    payee = e.get('objectif_chaine') == 'remuneration'
    v = (e.get('videos') or {}).get(D.name) or {}
    voulu = (a.get('duree') if isinstance(a.get('duree'), str) else None) or v.get('duree') or e.get('duree_videos') or ('moyenne' if payee else 'courte')
    return (voulu if voulu in ('tres_courte', 'courte') else 'moyenne'), payee


# entre quelles secondes doit tomber l'issue d'une partie (le vainqueur, l'évasion) ; la vidéo continue ensuite APRES secondes
APRES = 3.4
ISSUE = {'tres_courte': (12.5, 20.5), 'courte': (17.0, 31.0), 'moyenne': (42.0, 70.0)}


def bornes_issue(a, D):
    """(min, max, palier) : --duree-min et --duree-max s'ils sont donnés, sinon la durée voulue"""
    palier, payee = duree_voulue(a, D); tmin, tmax = ISSUE[palier]
    if payee and palier == 'moyenne': tmin = 61.5 - APRES
    if a.get('duree_min'): tmin = float(a['duree_min'])
    if a.get('duree_max'): tmax = float(a['duree_max'])
    if a.get('duree_min') or a.get('duree_max'):   # une durée demandée exprès : le palier est celui qu'elle donne vraiment
        if tmax <= tmin: tmin, tmax = (tmin, tmin + 14) if a.get('duree_min') and not a.get('duree_max') else (max(6.0, tmax - 14), tmax)
        milieu = (tmin + tmax) / 2 + APRES; palier = 'tres_courte' if milieu < 21 else 'courte' if milieu < 40 else 'moyenne'
    return tmin, tmax, palier


def registre(compte):
    f = dossier_compte(compte) / 'physique-faites.json'
    if f.exists():
        try: return json.loads(f.read_text(encoding='utf-8'))
        except Exception: pass
    return {}


def graine_auto(compte, fmt):
    """Une graine jamais utilisée pour ce format sur ce compte (déterministe : la n-ième vidéo d'un compte a toujours
    la même proposition, mais deux comptes n'ont jamais la même suite)."""
    deja = {int(x['graine']) for x in registre(compte).get(fmt, [])}
    base = int(hashlib.sha1(f'{compte}/{fmt}'.encode()).hexdigest()[:8], 16) % 900000 + 1000
    g = base
    while g in deja:
        g = (g * 7919 + 104729) % 999983 + 1000
    return g


def noter_graine(compte, fmt, graine, video, resume, **plus):
    """`plus` : ce que le format veut retrouver la fois d'après (le décor, le vainqueur…)"""
    if not compte: return
    d = dossier_compte(compte)
    if not d.exists(): return
    r = registre(compte)
    liste = [x for x in r.get(fmt, []) if not (int(x['graine']) == int(graine) and x.get('video') == video)]
    liste.append({'graine': int(graine), 'video': video, 'date': datetime.date.today().isoformat(), 'resume': resume, **plus})
    r[fmt] = liste
    (d / 'physique-faites.json').write_text(json.dumps(r, ensure_ascii=False, indent=1), encoding='utf-8')


def choisir_graine(a, fmt, video):
    g = a.get('graine', 'auto')
    if str(g) == 'auto':
        if not a.get('compte'):
            # sans compte : une graine tirée de l'heure (la vidéo ne sera pas notée dans un registre)
            return int(datetime.datetime.now().strftime('%H%M%S%f')) % 900000 + 1000
        return graine_auto(a['compte'], fmt)
    return int(g)


# ---------------- une vidéo qui ressemble à l'image d'accroche choisie ----------------
def ranger_fiche(image, scene):
    """à côté d'une image d'accroche, tout ce que le calcul a choisi pour elle (graine, décor, nombre de coupes…)"""
    ecrire_json(pathlib.Path(image).with_suffix('.json'), scene)


def comme(a):
    """--comme <image d'accroche> : ce que montrait l'image que la personne a choisie, pour que la vidéo soit bien celle-là ; {} sans --comme"""
    if not a.get('comme'): return {}
    f = pathlib.Path(str(a['comme'])).with_suffix('.json')
    try: return json.loads(f.read_text(encoding='utf-8'))
    except Exception: sys.exit(f'Pas de fiche à côté de cette image ({f.name}) : refais l’image avec --apercu, ou lance le calcul sans --comme.')


def lequel(mot, possibles, quoi, autrement={}):
    """« Pastèque », « un citron vert », « la Terre » -> le nom que l'outil connaît ; un nom inconnu arrête tout, avec la liste"""
    m = re.sub(r'[^a-z]', '', re.sub(r"^\s*(?:(?:une|un|les|le|la|des|du)\s+|l['’]\s*)", '', ''.join(c for c in unicodedata.normalize('NFD', str(mot).lower()) if unicodedata.category(c) != 'Mn')))
    m = autrement.get(m, m)
    if m not in possibles and m[:-1] in possibles: m = m[:-1]
    if m not in possibles: sys.exit(f'{quoi} « {mot} ». Possibles : {", ".join(possibles)}')
    return m


def pas_encore(rng, possibles, faits):
    """au hasard, mais jamais un de ceux que la chaîne vient de montrer"""
    return str(rng.choice([x for x in possibles if x not in faits] or list(possibles)))


# ---------------- écrire ----------------
def ecrire_json(chemin, x, joli=False):
    pathlib.Path(chemin).parent.mkdir(parents=True, exist_ok=True)
    pathlib.Path(chemin).write_text(json.dumps(x, ensure_ascii=False, indent=1 if joli else None, separators=None if joli else (',', ':')), encoding='utf-8')


def preparer_sans_voix(D, duree, couverture, phrases=''):
    """Le dossier d'une vidéo sans voix : le son est déjà dans voix_finale.wav (écrit par musique.Piste.ecrire)."""
    D = pathlib.Path(D)
    ecrire_json(D / 'minutage.json', {'duree': round(duree, 3), 'mots': []})
    cfg_f = D / 'config.json'
    cfg = {}
    if cfg_f.exists():
        try: cfg = json.loads(cfg_f.read_text(encoding='utf-8'))
        except Exception: cfg = {}
    cfg.update({'duree': round(duree, 2), 'couverture': round(couverture, 2), 'musique': None, 'sons': [], 'sousTitres': 'aucun'})
    ecrire_json(D / 'config.json', cfg, joli=True)
    (D / 'phrases.txt').write_text(phrases, encoding='utf-8')
    (D / 'controle.txt').write_text('Vidéo sans voix (calculée par le moteur physique) : rien à comparer.\n', encoding='utf-8')


def resume_physique(D, fmt, graine, essai, info):
    ecrire_json(pathlib.Path(D) / 'physique.json', {'format': fmt, 'graine': graine, 'essai': essai, **info}, joli=True)
