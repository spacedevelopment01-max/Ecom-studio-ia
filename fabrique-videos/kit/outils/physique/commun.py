"""Clap — moteur physique : ce qui sert aux formats calculés (echappe, course, fondhypnotique, decoupe).

- La graine : un nombre qui décide de tout le hasard d'une vidéo. Même graine = même vidéo ; graine nouvelle = vidéo
  nouvelle. `--graine auto --compte <compte>` en prend une jamais utilisée sur ce compte et la note dans
  donnees/comptes/<compte>/physique-faites.json (le registre).
- Le dossier d'une vidéo sans voix : voix_finale.wav (tout le son de la vidéo), minutage.json sans mots, phrases.txt,
  controle.txt, config.json (« musique »: null, « sousTitres »: « aucun »), comme le fait outils/sans_voix.py.
- Les données lues par le moteur vidéo : <dossier>/medias/<nom>.json (et .bin), copiées par outils/rendu.py.
"""
import datetime, hashlib, json, pathlib, sys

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


def noter_graine(compte, fmt, graine, video, resume):
    if not compte: return
    d = dossier_compte(compte)
    if not d.exists(): return
    r = registre(compte)
    liste = [x for x in r.get(fmt, []) if not (int(x['graine']) == int(graine) and x.get('video') == video)]
    liste.append({'graine': int(graine), 'video': video, 'date': datetime.date.today().isoformat(), 'resume': resume})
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
