#!/usr/bin/env python3
"""L'épreuve de clarté, avant la voix (3.17, règle du propriétaire « Clair d'abord » : « j'ai rien compris à l'histoire en
l'écoutant et en regardant »). Gratuit (abonnement Claude de l'utilisateur, comme tout le travail de Clap) ; une minute.

  python3 outils/juge_clarte.py --compte <compte> --video <id>

Un autre Claude, qui n'a pas écrit le texte, le lit comme un spectateur qui ne connaît ni l'histoire ni le sujet, sans
aucune recherche : il doit retrouver dans le texte seul, phrase à l'appui, qui, ce qui s'est passé, où et quand, pourquoi
c'était un problème ou un mystère, comment ça avance, et la fin, puis raconter l'histoire en 3 phrases. Ce qu'il sait déjà
d'ailleurs ne compte pas : un point sans phrase du texte qui le dit est un point manquant. Il note aussi les étapes sautées,
les « il » ou « son » dont on ne sait pas de qui ils parlent, et les mots qu'un inconnu ne comprend pas.
Écrit <dossier>/clarte.json = {signature, date, ok, recit, points, problemes}. Le jugement ne vaut que pour le texte jugé :
changer un mot de texte.txt demande une nouvelle épreuve (outils/ecriture.py le vérifie).
"""
import difflib, hashlib, json, os, pathlib, re, sys, time
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import comptes
import juge_accroches as JA
from systeme import lire_texte, ecrire_json

for f in (sys.stdout, sys.stderr):
    try: f.reconfigure(encoding='utf-8')
    except Exception: pass

# les styles qui racontent une histoire (les mêmes que la règle « vraie personne » d'outils/ecriture.py)
RACONTES = ('dessin', 'histoire_ecran', 'reel', 'peur', 'dossier', 'bonhommes', 'dessinvie', 'presentateur', 'pov', 'etsi', 'objets', 'lepourquoi', 'motion', 'decryptage', 'mannequins')
DATE = '2026-12-10'
POINTS = (('qui', 'de qui (ou de quoi) parle l’histoire'),
          ('quoi', 'ce qui s’est passé : ce que cette personne a fait, ou ce qui lui est arrivé'),
          ('ou_quand', 'où et quand'),
          ('probleme', 'pourquoi c’était un problème, un mystère, ou pourquoi ça compte'),
          ('comment', 'comment ça avance ou se dénoue, étape par étape'),
          ('fin', 'comment ça finit'))
# 3.18 (essais de la fleuriste, 11 décembre 2026 : « on peut pas donner au client un Clap qui met 8 ans à faire une vidéo ») :
# une vidéo qui explique (le pourquoi, un objet qui parle de lui) n'est pas une histoire : le juge y cherche la question, la
# réponse et ses étapes, pas « où et quand »
EXPLIQUES = ('lepourquoi', 'objets', 'motion', 'decryptage')
POINTS_EXPLIQUE = (('sujet', 'de quoi (ou de qui) parle la vidéo'),
                   ('question', 'la question, le mystère ou l’étonnement posé au début'),
                   ('reponse', 'la réponse'),
                   ('etapes', 'comment ça marche ou pourquoi, étape par étape'),
                   ('fin', 'la conclusion'))
LIMITE = 3   # au bout de 3 épreuves sur une vidéo, on ne réécrit plus « mieux » : on retire ou on simplifie ce qui n'est pas compris
ARRET = 5    # 3.25 : au bout de 5, la vidéo s'arrête avant la voix (rien n'est payé), jamais une voix sur un texte qu'on ne comprend pas
# 3.25 (« Toutes les vidéos ne passent plus » ; « corriger ne veut pas dire contourner le problème ») : avant, au bout de 3
# épreuves la vidéo continuait quand même vers la voix ; le contrôleur trouvait ensuite le même passage incompris, qui ne se
# corrige qu'avec d'autres mots, donc une nouvelle voix : la vidéo finissait sur « À revoir ». Maintenant, à la 3e épreuve
# ratée, Clap retire ou simplifie ce qui n'est pas compris (une étape dite en une phrase simple, un détail en moins, le nom au
# lieu du « il »), ce qui passe presque toujours ; une vidéo qui ne passe toujours pas à la 5e s'arrête avant la voix.
SIMPLIFIER = ('Ne réécris plus ces passages « en mieux » : SIMPLIFIE. Pour chacun, soit tu le retires (un détail, une étape '
              'qui n’est pas indispensable), soit tu le dis en une phrase courte et concrète (le nom plutôt que « il », '
              'le mot de tous les jours plutôt que le mot savant, une seule idée par phrase). Si l’histoire ne tient pas '
              'clairement dans la durée, prends un angle plus simple ou une durée plus longue. Puis refais l’épreuve.')
def points_du(style): return POINTS_EXPLIQUE if style in EXPLIQUES else POINTS
SANS_OBJET = {'ou_quand'}   # une histoire « Et si… » ou un objet qui parle n'a pas toujours de lieu ni de date

def norm(t): return ' '.join(re.findall(r"[\wÀ-ÿœ]+", re.sub(r'\[[^\]]*\]', ' ', str(t)).lower().replace('’', "'")))

def signature(texte):
    return hashlib.sha256(norm(texte).encode('utf-8')).hexdigest()[:24]

def cite(q, texte):
    """La phrase citée par le juge est bien dans le texte (à quelques mots près sur les bords). Une citation en plusieurs
    morceaux (« … […] … », « … / … ») compte si chacun de ses morceaux y est."""
    bouts = [b for b in re.split(r'\[\s*(?:…|\.\.\.)\s*\]|\s(?:…|\.\.\.)\s|\s/\s', str(q)) if len(norm(b)) >= 6]
    if len(bouts) > 1: return all(cite(b, texte) for b in bouts)
    nq, nt = norm(q), norm(texte)
    if len(nq) < 6: return False
    if nq in nt: return True
    m = difflib.SequenceMatcher(None, nq, nt, autojunk=False).find_longest_match(0, len(nq), 0, len(nt))
    return m.size >= 0.8 * len(nq)

def consigne(texte, style, dv):
    pts = '\n'.join(f'- « {k} » : {l}' for k, l in points_du(style))
    return f"""Tu es le SPECTATEUR NEUF de Clap. Tu n'as pas écrit ce texte : c'est celui d'une petite vidéo verticale (style « {style} »), tel qu'on l'entend, mot pour mot. Imagine quelqu'un qui fait défiler son téléphone, qui n'a JAMAIS entendu parler de cette histoire ni de ce sujet, et qui l'entend une seule fois.
Règles strictes :
- N'ouvre aucune page web, ne fais aucune recherche, ne lis aucun autre fichier. Tu juges le texte ci-dessous, et rien d'autre.
- Ce que tu sais déjà de cette histoire ne compte pas. Pour chaque point, tu dois citer, MOT POUR MOT, la phrase du texte qui le dit. Si aucune phrase ne le dit clairement, le point manque, même si tu connais la réponse par ailleurs.
- Un « il », « elle », « son », « ce type » compte seulement si on sait sans hésiter de qui il parle. Un mot qu'un inconnu pressé ne comprend pas (mot technique, mot anglais, sigle, nom jamais présenté) rend le point flou.
- Sois exigeant sur ce qui empêche de comprendre, et seulement là-dessus : si tu as dû relire ou deviner l'essentiel, ce n'est pas clair. Une vidéo de 30 secondes ne dit pas tout : une précision en plus, un détail qu'on devine sans effort, une tournure que tu aurais préférée ne sont PAS des problèmes. Ne cherche pas la petite bête.
- Pour chaque étape sautée et chaque mot flou, dis s'il est GRAVE : « grave » = sans ça, ce spectateur ne comprend pas l'histoire ou l'explication, il décroche. Tout le reste est un détail (« grave »: false).

Le texte :
<<<
{texte.strip()}
>>>

Les points à retrouver :
{pts}
{'' if style in EXPLIQUES else '(« ou_quand » peut valoir « sans_objet » seulement pour une histoire imaginaire ou un « Et si… ».)'}

Écris ton rapport, et seulement lui, dans {dv}/clarte-jugement.json :
{{"points": {{"{points_du(style)[0][0]}": {{"compris": "ce que tu as compris, en mots simples", "phrase": "la phrase du texte, mot pour mot", "clair": true, "manque": "ce qui manque pour comprendre, ou vide"}}, …un objet par point de la liste…}},
 "recit": "l'histoire ou l'explication racontée en 3 phrases, seulement avec ce que dit le texte",
 "sauts": [{{"texte": "une étape qui manque entre deux phrases : on passe de … à … sans savoir comment", "grave": true}}, …],
 "flous": [{{"texte": "« le mot ou le pronom » : pourquoi on ne comprend pas", "grave": false}}, …]}}
« clair » vaut false seulement si on ne comprend vraiment pas ce point.
Listes vides s'il n'y a rien. Puis arrête-toi."""

def _compter_appel():
    """3.21 : un appel au modèle de plus (outils/temps.py le note avec le temps de l'étape)"""
    try:
        import temps; temps.appel()
    except Exception: pass

def juger_par_clap(compte, vid, texte):
    _compter_appel()
    import urllib.error, urllib.request
    jeton, port = os.environ.get('CLAP_JETON', ''), os.environ.get('CLAP_PORT', '4317')
    corps = json.dumps({'compte': compte, 'video': vid, 'consigne': texte}).encode('utf-8')
    req = urllib.request.Request(f'http://127.0.0.1:{port}/api/juge-clarte', data=corps, method='POST',
                                 headers={'x-clap-jeton': jeton, 'content-type': 'application/json'})
    try:
        # 3.29 : jamais par le proxy de l'ordinateur (réseau d'entreprise) : Clap est sur cet ordinateur, le proxy ne le voit pas
        with urllib.request.build_opener(urllib.request.ProxyHandler({})).open(req, timeout=3600) as r: j = json.loads(r.read().decode('utf-8') or '{}')
    except urllib.error.HTTPError as e:
        try: j = json.loads(e.read().decode('utf-8'))
        except Exception: j = {'erreur': f'erreur {e.code}'}
    except Exception as e: return f'le serveur de Clap ne répond pas ({e})'
    return j.get('erreur')

def juger_a_la_main(texte):
    """Copie personnelle du vendeur, sans serveur : le juge est lancé directement, sans recherche web."""
    _compter_appel()
    import shutil, subprocess
    from systeme import RACINE
    c = shutil.which('claude') or shutil.which('claude.cmd')
    if not c: return 'Claude introuvable pour juger'
    r = subprocess.run([c, '-p', '--permission-mode', 'acceptEdits', '--disallowedTools', 'WebSearch,WebFetch'], input=texte, text=True,
                       encoding='utf-8', cwd=str(RACINE), capture_output=True, timeout=3600)
    return None if r.returncode == 0 else (r.stderr or r.stdout or 'le juge s’est arrêté')[-300:]

def remarque(s):
    """(texte, grave) d'une étape sautée ou d'un mot flou ; écrite sans gravité (ancien rapport), elle compte comme grave"""
    if isinstance(s, dict): return str(s.get('texte') or '').strip(), s.get('grave') is not False
    return str(s).strip(), True

def details(j):
    """les remarques que le juge dit lui-même sans gravité : des conseils, qui ne bloquent jamais"""
    if not isinstance(j, dict): return []
    D = [('étape à préciser : ' if c == 'sauts' else 'mot à préciser : ') + q for c in ('sauts', 'flous')
         for q, g in map(remarque, j.get(c) or []) if q and not g]
    return [x[:220] for x in D][:6]

def evaluer(j, texte, style=None):
    """Le rapport du juge → (points, problèmes qui empêchent de comprendre). Chaque phrase citée est revérifiée dans le
    texte : une citation introuvable veut dire que le juge l'a sue d'ailleurs, et le point manque. Les remarques que le
    juge dit sans gravité ne sont pas des problèmes (details())."""
    P, pts, R = [], [], (j.get('points') if isinstance(j, dict) else None) or {}
    for k, l in points_du(style):
        x = R.get(k) if isinstance(R.get(k), dict) else {}
        q, clair, manque = str(x.get('phrase') or ''), x.get('clair') is True, str(x.get('manque') or '').strip()
        so = k in SANS_OBJET and x.get('sans_objet') is True
        trouve = so or cite(q, texte)
        pts.append({'point': k, 'compris': str(x.get('compris') or ''), 'phrase': q, 'clair': clair, 'sans_objet': so, 'trouve': trouve})
        if so: continue
        if not q or not trouve:
            P.append(f'on ne comprend pas {l} : aucune phrase du texte ne le dit' + (f' ({manque})' if manque else '') + ' : ajoute une phrase simple qui le dit')
        elif not clair:
            P.append(f'{l} : flou pour un spectateur qui ne connaît pas l’histoire' + (f' ({manque})' if manque else '') + f' ; phrase concernée : « {q[:70]} »')
    for s in (j.get('sauts') or [])[:5] if isinstance(j, dict) else []:
        q, g = remarque(s)
        if q and g: P.append(f'étape sautée : {q[:200]}')
    for s in (j.get('flous') or [])[:6] if isinstance(j, dict) else []:
        q, g = remarque(s)
        if q and g: P.append(f'pas compris : {q[:200]}')
    return pts, P

def lire_texte_video(d, v):
    f = d / 'texte.txt'
    return lire_texte(f) if f.exists() else '\n'.join(x.get('phrase', '') for x in v.get('texte') or [])

def exigee(v, style):
    """L'épreuve est demandée aux histoires racontées écrites depuis 3.17."""
    return style in RACONTES and str(v.get('cree') or '') >= DATE and not v.get('sans_voix')

def jugement_valable(d, texte):
    """(jugement, None) si clarte.json juge ce texte-là, sinon (None, la raison)."""
    f = d / 'clarte.json'
    if not f.exists(): return None, 'le texte n’a pas passé l’épreuve de clarté : lance outils/juge_clarte.py (un spectateur qui ne connaît pas l’histoire doit la comprendre du premier coup)'
    try: j = json.loads(lire_texte(f))
    except Exception: return None, 'clarte.json illisible : refais l’épreuve de clarté (outils/juge_clarte.py)'
    if j.get('signature') != signature(texte): return None, 'le texte a changé depuis l’épreuve de clarté : refais-la (outils/juge_clarte.py)'
    return j, None

def bilan(j, texte, style, essais):
    """Ce que clarte.json garde de cette épreuve. Seul un texte compris passe (3.25 : plus de « la vidéo continue au bout de 3
    épreuves ») ; « arret » = la 5e épreuve ratée : la vidéo s'arrête avant la voix."""
    pts, P = evaluer(j, texte, style)
    return {'signature': signature(texte), 'date': time.strftime('%Y-%m-%d %H:%M'), 'ok': not P, 'recit': str(j.get('recit') or ''),
            'points': pts, 'problemes': P, 'reste': [], 'details': details(j), 'essais': essais, **({'arret': True} if P and essais >= ARRET else {})}

def main():
    a = sys.argv[1:]
    if '--compte' not in a or '--video' not in a: print(__doc__); sys.exit(1)
    compte, vid = a[a.index('--compte') + 1], a[a.index('--video') + 1]
    base = comptes.dossier(compte); e = json.loads(lire_texte(base / 'etat.json'))
    v = (e.get('videos') or {}).get(vid)
    if v is None: sys.exit(f'La vidéo « {vid} » n’existe pas dans la chaîne « {compte} ».')
    d = base / 'videos' / vid
    texte = lire_texte_video(d, v)
    if len(JA.phrases(texte)) < 2: sys.exit('⚠️ Pas de texte à juger (texte.txt vide).')
    try: avant = json.loads(lire_texte(d / 'clarte.json'))
    except Exception: avant = {}
    essais = int(avant.get('essais') or (1 if avant else 0)) + 1
    f = d / 'clarte-jugement.json'
    try: f.unlink()
    except FileNotFoundError: pass
    debut = time.time()
    print('Un spectateur qui ne connaît pas l’histoire lit le texte…', flush=True)
    c = consigne(texte, v.get('style') or 'dessin', f'donnees/comptes/{compte}/videos/{vid}')
    err = juger_par_clap(compte, vid, c) if os.environ.get('CLAP_JETON') else juger_a_la_main(c)
    try: j = json.loads(lire_texte(f)) if f.exists() and f.stat().st_mtime >= debut - 1 else None
    except Exception: j = None
    if not isinstance(j, dict) or not isinstance(j.get('points'), dict):
        sys.exit(f'⚠️ Le juge n’a pas rendu son rapport{" (" + err + ")" if err else ""}. Relance-le une fois ; s’il échoue encore, dis-le dans le mot de fin.')
    sortie = bilan(j, texte, v.get('style') or 'dessin', essais)
    P = sortie['problemes']
    ecrire_json(d / 'clarte.json', sortie, ensure_ascii=False, indent=1)
    try: f.unlink()
    except OSError: pass
    print('Ce qu’il a compris : ' + sortie['recit'])
    if P and sortie.get('arret'):
        print(f'⛔ {essais} épreuves sans que l’histoire soit comprise : la vidéo ne part pas à la voix. Arrête-toi ici, rien n’est payé : '
              f'outils/etat.py erreur <id de la demande> "Je n’arrive pas à rendre cette histoire assez claire pour quelqu’un qui ne la connaît pas, '
              f'dans cette durée. Rien n’est payé. Choisis une durée plus longue ou une autre idée." --compte {compte}. Ce qui n’est pas compris :')
        for p in P: print('  - ' + p)
        sys.exit(3)
    if P and essais >= LIMITE:
        print(f'⚠️ Pas assez clair (épreuve {essais}, la vidéo s’arrête avant la voix à la {ARRET}e). ' + SIMPLIFIER)
        for p in P: print('  - ' + p)
        sys.exit(2)
    if P:
        print(f'⚠️ Pas assez clair (épreuve {essais}). Réécris ces passages (une phrase simple pour chaque étape), puis refais l’épreuve :')
        for p in P: print('  - ' + p)
        sys.exit(2)
    print('✅ Clair : un spectateur qui ne connaît pas l’histoire la comprend du premier coup.')
    for x in sortie['details']: print('  (conseil, sans obligation) ' + x)

if __name__ == '__main__':
    import temps   # 3.21 : le temps de cette étape est noté (outils/temps.py)
    temps.mesurer('juge:clarte', main)
