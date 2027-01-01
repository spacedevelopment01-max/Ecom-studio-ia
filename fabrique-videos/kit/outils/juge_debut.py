#!/usr/bin/env python3
"""Le juge du vrai début : une fois la vidéo montée, un autre Claude, qui ne l'a pas fabriquée, regarde les VRAIES images du
début. Gratuit (l'abonnement Claude de l'utilisateur), deux à quatre minutes.

  python3 outils/juge_debut.py --compte <compte> --video <id>              le jugement (écrit debut-jugement.json)
  python3 outils/juge_debut.py --compte <compte> --video <id> --garder-celle-ci
        jugement d'une version qui corrige une vraie faute (un fait faux, un texte coupé) : elle reste même si sa note baisse
  python3 outils/juge_debut.py --compte <compte> --video <id> --restaurer  remet le meilleur montage gardé
  python3 outils/juge_debut.py --compte <compte> --video <id> --restaurer --n <n>  remet le montage n (salle de montage, « Restaurer »)
  python3 outils/juge_debut.py --compte <compte> --video <id> --versions   la liste des montages gardés et leurs notes
  python3 outils/juge_debut.py --compte <compte> --video <id> --si-besoin  juge seulement si le contrôleur en a besoin (aucun
        jugement de CETTE vidéo-là) ; sinon ne fait rien, en une seconde. 3.27 : le contrôleur de Clap le lance lui-même avant
        chaque contrôle, pour qu'une vidéo ne soit plus jamais arrêtée parce que son début n'a pas été (re)jugé. Il ne remet
        jamais un ancien montage (la vidéo a pu être remontée à la demande du client).

3.21 (audit des deux premières secondes, 12 décembre 2026) : le juge est vraiment aveugle, en trois temps séparés.
  1. Un spectateur regarde les images SANS LE SON (0 ; 0,5 ; 1 ; 1,5 ; 1,97 ; 3 ; 4 et 5 s). Il ne connaît ni le titre, ni le
     sujet, ni l'accroche voulue, ni la fin ; il est lancé dans un dossier vide, hors de Clap (aucune consigne de Clap, aucun
     fichier de la vidéo, aucune recherche). Il dit ce qu'il a vu, ce qu'il attend juste après, le détail qui l'a guidé, ce qui
     le gêne, et s'il reste ; « inconnu » quand il ne sait pas. Aucun score de viralité.
  2. Un AUTRE spectateur, qui n'a pas lu le premier, regarde les mêmes images avec les mots de la voix et leur temps (il ne peut
     pas entendre le ton : c'est noté comme une limite, la voix s'écoute à part).
  3. Un relecteur lit leurs réponses, la promesse (l'accroche choisie, le texte à l'écran voulu, la fin écrite avant) et les
     mesures de la vidéo (outils/debut_mesures.py : le mot qui donne son sens, le premier changement à l'image). Il dit si le
     sujet est compris, si l'attente est la bonne, la première seconde où la vidéo tient une part de sa promesse, ce qui reste
     flou à 2 s, ce qui manque à 5 s, et UNE correction prioritaire au plus. Il note aussi les 5 critères d'avant (pour comparer).
  Le début est validé quand le spectateur avec les mots reste, que le sujet est compris et l'attente cohérente, et que la note
  atteint 8 : la note seule ne décide plus (elle varie d'un passage à l'autre : outils/juge_stabilite.py la mesure).
Le meilleur montage est gardé : chaque montage jugé est rangé dans <dossier>/versions/ ; si un nouveau montage est jugé moins
bon que le meilleur gardé, le meilleur revient tout seul (vidéo, plans, réglages) et Clap le dit. Un montage qui corrige une
vraie faute se juge avec --garder-celle-ci.

Avant 3.21 (garde pour comparer : outils/juge_stabilite.py --ancien) : un seul spectateur, qui recevait le texte à l'écran voulu,
notait 5 critères sur une planche de 0 à 3 s.

Le jugement ne vaut que pour la vidéo jugée (son empreinte) : un nouveau rendu demande un nouveau jugement (outils/verifier.py
le vérifie).
"""
import json, os, pathlib, shutil, sys, tempfile, time
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import comptes, systeme
from systeme import lire_texte, ecrire_json, RACINE

for f in (sys.stdout, sys.stderr):
    try: f.reconfigure(encoding='utf-8')
    except Exception: pass

NOTE_MIN = 8
TOURS_MAX = 3            # au bout de 3 jugements, la vidéo continue : le reste est noté pour le contrôleur (comme l'épreuve de clarté)
TEMPS_ANCIEN = (0.0, 0.5, 1.0, 1.5, 2.0, 3.0)
TEMPS = (0.0, 0.5, 1.0, 1.5, 1.97, 3.0, 4.0, 5.0)   # 1,97 : « juste avant 2 s » (l'image horodatée à 2,000 s n'est plus dans les 2 s)
CRITERES = ('image 0', 'ensemble', 'vite', 'verrou', 'lisible')
CHANGEMENTS = ('image 0', 'texte à l’écran', 'voix', 'le moment', 'rien')
VERSIONS_MAX = 3         # montages gardés par vidéo : le meilleur et les deux derniers
FICHIERS_VERSION = ('video.mp4', 'plans.tsx', 'config.json', 'controle.jpg', 'couverture.jpg', 'medias.json', 'textes.json')
LIMITE_SON = 'le juge lit les mots et leur temps ; il n’entend ni le ton, ni le jeu, ni le mixage : la voix s’écoute à part'

def fichier_video(base, v, d):
    f = (v.get('video') or {}).get('fichier')
    return base / f if f else d / 'video.mp4'

def empreinte(V):
    """la vidéo jugée : sa taille et sa date ; un nouveau rendu change l'empreinte"""
    s = os.stat(V); return f'{s.st_size}-{int(s.st_mtime)}'

def planche(V, d, temps=TEMPS_ANCIEN, nom='debut.jpg', dossier=None):
    """controle/debut.jpg : les images du début côte à côte, le temps écrit sur chacune (3 colonnes pour 6 images, 4 au-delà).
    Une vidéo plus courte que le dernier temps : les images après la fin ne sont pas prises (jamais lu au-delà de la dernière)."""
    import subprocess
    from PIL import Image, ImageDraw, ImageFont
    C = dossier or (d / 'controle'); C.mkdir(parents=True, exist_ok=True)
    try: fin = systeme.duree(V) or None
    except Exception: fin = None
    try: fps = systeme.cadence(V)
    except Exception: fps = None
    I = []
    for t in systeme.temps_lisibles(temps, fin, fps):   # 3.21 : jamais au-delà de la dernière image, quelle que soit la cadence
        f = C / f'debut-{int(round(t * 100)):03d}.png'
        subprocess.run([systeme.ffmpeg(), '-v', 'error', '-y', '-ss', f'{t:.2f}', '-i', str(V), '-frames:v', '1', '-vf', 'scale=360:-2', str(f)],
                       capture_output=True)
        if f.exists(): I.append((t, Image.open(f).convert('RGB')))
    if not I: return None
    col = 3 if len(temps) <= 6 else 4
    lignes = (len(I) + col - 1) // col
    w, h = I[0][1].size
    P = Image.new('RGB', (w * col + 10 * (col + 1), (h + 50) * lignes + 10), (24, 24, 24)); D = ImageDraw.Draw(P)
    try: police = ImageFont.truetype(str(RACINE / 'moteur' / 'public' / 'polices' / 'Bricolage-800.ttf'), 30)
    except Exception: police = ImageFont.load_default()
    for k, (t, im) in enumerate(I):
        x, y = 10 + (k % col) * (w + 10), 10 + (k // col) * (h + 50)
        P.paste(im.resize((w, h)), (x, y + 40))
        D.text((x, y), (f'{t:.2f} s' if abs(t * 10 - round(t * 10)) > 1e-6 else f'{t:.1f} s').replace('.', ','), fill=(255, 220, 80), font=police)
    out = C / nom; P.save(out, quality=88)
    for t in temps:
        try: (C / f'debut-{int(round(t * 100)):03d}.png').unlink()
        except OSError: pass   # 3.29 : absente, ou tenue un instant par un antivirus : la planche est faite, on continue
    return out

def mots_du_debut(d, jusqua=5.0):
    """« 0,1 s : mot » pour chaque mot dit dans les 5 premières secondes (minutage.json, sinon mots.json)"""
    L = []
    for nom in ('minutage.json', 'mots.json'):
        f = d / nom
        if not f.exists(): continue
        try: j = json.loads(lire_texte(f))
        except Exception: continue
        M = j.get('mots') if isinstance(j, dict) else j
        for m in M or []:
            if not isinstance(m, dict) or not str(m.get('w', '')).strip(): continue
            s = float(m.get('s') or 0)
            if s > jusqua: break
            L.append(f"{s:.1f} s : {str(m['w']).strip()}".replace('.', ',', 1))
        if L: break
    return L

# ---------- avant 3.21 : un seul spectateur, qui recevait le texte à l'écran voulu (gardé pour comparer) ----------

def consigne_ancienne(compte, vid, d, mots, ecran, sans_voix, image=None, sortie=None):
    dv = f'donnees/comptes/{compte}/videos/{vid}'
    image = image or f'{dv}/controle/debut.jpg'; sortie = sortie or f'{dv}/debut-jugement-brut.json'
    voix = ('Ce que la voix dit, mot par mot, avec le moment où chaque mot commence :\n' + '\n'.join(mots)) if mots else \
           ('Cette vidéo n’a pas de voix : tout passe par l’image et le texte à l’écran.' if sans_voix else 'La voix n’a pas pu être lue.')
    return f"""Tu es un SPECTATEUR PRESSÉ qui fait défiler des vidéos courtes sur son téléphone. Tu ne connais ni cette chaîne, ni cette histoire, ni comment la vidéo a été fabriquée, et tu ne cherches rien. Tu ne lis aucun autre fichier que ceux cités ici, et tu ne modifies rien d'autre que ton rapport.
Regarde l'image {image} : ce sont les vraies images du début de la vidéo, à 0 ; 0,5 ; 1 ; 1,5 ; 2 et 3 secondes (le temps est écrit en jaune au-dessus de chacune).
{voix}
{('Le texte écrit à l’écran voulu par le monteur : « ' + ecran + ' » (vérifie sur les images qu’il est bien là, lisible).') if ecran else ''}
Mets-toi à la place de quelqu'un qui voit passer cette vidéo au milieu de cent autres. Écris d'abord ce que tu as RESSENTI à la première seconde (« ressenti », quelques mots), puis « arret » = 1 si tu te serais vraiment arrêté de faire défiler, 0 sinon (tu as seulement compris une information, rien ne t'a piqué, ou tu ne comprends pas de quoi ça parle).
Puis note 5 critères, chacun 0, 0,5 ou 1 :
1. « image 0 » : à 0 s, le sujet est déjà là, fort, et se comprend sans le son, comme une miniature (jamais un fond vide, un titre, un logo, un fondu, un élément qui arrive depuis rien) ;
2. « ensemble » : l'image, le texte à l'écran et la voix disent la même chose au même moment ; ce qu'on entend se voit (jamais une image qui parle d'autre chose que la voix) ;
3. « vite » : avant 2 s, tu sais de quoi ça parle et ce qu'on te promet ; aucune mise en place, aucune présentation, aucun contexte (date, lieu) avant l'étonnant ;
4. « verrou » : entre 2 et 5 s, quelque chose te donne une deuxième raison de rester (un détail qui contredit, l'enjeu qui monte, la promesse précise), sans te donner la réponse ;
5. « lisible » : tout texte à l'écran se lit d'un coup d'œil (grand, contrasté, rien de coupé, rien de caché par les sous-titres) et ne cache pas le sujet.
Écris ton rapport, et seulement lui, dans {sortie} :
{{"ressenti": "…", "arret": 1, "criteres": [1, 1, 0.5, 1, 1], "defaut": "ce qui t'aurait fait partir, en une phrase simple (vide s'il n'y a rien)", "a_changer": "image 0" | "texte à l'écran" | "voix" | "le moment" | "rien", "mieux": "une piste concrète, jamais une phrase toute faite"}}
Puis arrête-toi."""

consigne = consigne_ancienne   # nom d'avant 3.21

# ---------- 3.21 : le spectateur aveugle et le relecteur ----------

def consigne_spectateur(image, sortie, mots=None, sans_voix=False):
    """Le premier spectateur : il ne sait rien. mots = None : passage muet (images seules, les sous-titres incrustés compris)."""
    if mots is None:
        voix = 'Tu regardes SANS LE SON : tu n’as que les images (si des mots sont écrits sur l’image, tu peux les lire).'
    elif mots:
        voix = ('Tu as le son : voici les mots dits par la voix, avec le moment où chaque mot commence (tu ne peux pas entendre le ton, '
                'seulement les mots) :\n' + '\n'.join(mots))
    else:
        voix = 'Cette vidéo n’a pas de voix : tout passe par l’image et le texte écrit sur l’image.' if sans_voix else 'Tu n’as pas les mots de la voix.'
    return f"""Tu es une personne qui fait défiler des vidéos courtes sur son téléphone. Tu ne sais rien de cette vidéo : ni son titre, ni son sujet, ni sa suite, ni qui l'a faite. Tu ne cherches rien, tu ne lis aucun autre fichier que l'image citée ici, et tu n'écris rien d'autre que ton rapport.
Regarde l'image {image} : ce sont les vraies images du début de la vidéo, dans l'ordre, à 0 ; 0,5 ; 1 ; 1,5 ; 1,97 ; 3 ; 4 et 5 secondes (le temps est écrit en jaune au-dessus de chacune ; s'il en manque, la vidéo est plus courte).
{voix}
Cette vidéo passe au milieu de cent autres dans ton fil : la plupart, tu les passes en moins de deux secondes, dès que rien ne t'étonne, que tu ne vois pas ce qui va se passer ou que ça ressemble à un cours. Si deux images qui se suivent sont presque pareilles, c'est que rien n'a bougé à l'écran entre elles. Regarde ce seul extrait une fois. Réponds en phrases courtes, sans rien ajouter que l'extrait ne permet pas de savoir ; si une réponse t'échappe, écris « inconnu ». Ne donne ni score de viralité ni prévision de vues.
- « vu » : ce que tu as vu (et entendu, si tu as les mots), en une phrase ;
- « compris_a » : à quelle image (son temps en secondes, un nombre) tu as compris de quoi ça parle ; null si tu n'as pas compris ;
- « attente » : l'action, la question ou le résultat que tu attends juste après ;
- « detail » : le détail visible (ou le mot) qui t'a guidé ;
- « gene » : ce qui te gêne (rien, je ne comprends pas le sujet, je ne vois pas l'intérêt de continuer, l'image est trop chargée, je n'ai pas eu le temps de lire, la voix ou le texte me gêne, je connais déjà la réponse, ou autre chose en quelques mots) ;
- « envie_2s » : ton envie de rester, à l'image de 1,97 s, de 0 à 4 : 0 = j'ai déjà passé, 1 = je passe sans doute, 2 = j'hésite, 3 = je reste sans doute, 4 = je reste sûrement ; « envie_5s » : la même chose à 5 s (honnêtement : la plupart des vidéos de ton fil n'ont pas plus de 1) ;
- « ressenti » : ce que tu as ressenti à la première seconde, en quelques mots.
Écris ton rapport, et seulement lui, dans {sortie} :
{{"vu": "…", "compris_a": 0.5, "attente": "…", "detail": "…", "gene": "…", "envie_2s": 2, "envie_5s": 1, "ressenti": "…"}}
Puis arrête-toi."""

def consigne_relecteur(image, sortie, promesse, muet, son, mots, mesures, sans_voix=False):
    """Le relecteur : il connaît la promesse et compare les souvenirs des deux spectateurs (qui ne la connaissaient pas)."""
    p = json.dumps(promesse, ensure_ascii=False, indent=1)
    voix = ('Les mots de la voix, avec leur temps :\n' + '\n'.join(mots)) if mots else ('La vidéo n’a pas de voix.' if sans_voix else 'Les mots de la voix manquent.')
    return f"""Tu es le relecteur du début d'une vidéo courte verticale. Deux spectateurs qui ne savaient rien l'ont regardée séparément : le premier sans le son, le second avec les mots de la voix. Toi, tu connais ce que la vidéo voulait faire comprendre. Tu ne lis aucun autre fichier que l'image citée, tu ne cherches rien sur le web et tu n'écris rien d'autre que ton rapport.
Les images du début : {image} (0 ; 0,5 ; 1 ; 1,5 ; 1,97 ; 3 ; 4 et 5 s, le temps en jaune).
{voix}
La promesse voulue par le monteur (ce que la vidéo devait faire comprendre et attendre) :
{p}
Les mesures faites sur la vidéo :
{json.dumps(mesures, ensure_ascii=False)}
Réponse du spectateur SANS LE SON : {json.dumps(muet, ensure_ascii=False)}
Réponse du spectateur AVEC LES MOTS : {json.dumps(son, ensure_ascii=False)}
Distingue les faits, la compréhension et la préférence.
- « compris » : 1 si le spectateur avec les mots a compris le sujet voulu, 0,5 à moitié, 0 sinon ; « compris_muet » : la même chose pour le spectateur sans le son ;
- « attente_coherente » : 1 si ce qu'il attend est bien ce que la vidéo va donner (sa promesse), 0,5 à peu près, 0 s'il attend autre chose ;
- « premiere_preuve » : la première seconde (un nombre) où la vidéo rend une partie de ce qu'elle promet (un indice, une image qui montre, un premier élément de réponse) ; null si rien avant 5 s ;
- « flou_2s » : ce qui reste flou à 2 s (vide si rien) ; « manque_5s » : ce qui manque encore à 5 s pour ce format (vide si rien) ;
- « correction » : UNE seule correction prioritaire, concrète et localisée (quoi, à quel moment), ou vide si aucune n'est justifiée ; « a_changer » : "image 0", "texte à l’écran", "voix", "le moment" ou "rien" ;
- « criteres » : comme avant, pour comparer, 5 notes de 0, 0,5 ou 1 : image 0 (à 0 s le sujet est déjà là, fort, compréhensible sans le son), ensemble (image, texte et voix disent la même chose au même moment), vite (avant 2 s on sait de quoi ça parle et ce qu'on promet), verrou (entre 2 et 5 s une deuxième raison de rester, sans la réponse), lisible (tout texte se lit d'un coup d'œil et ne cache pas le sujet) ;
- « contradiction » : une contradiction vérifiable entre l'image, la voix et la promesse (une image qui montre autre chose que ce qui est dit, une fausse preuve), ou vide.
Une image volontairement immobile (une illusion d'optique, un jeu où l'on cherche) ou une vidéo sans voix n'est pas un défaut en soi.
Écris ton rapport, et seulement lui, dans {sortie} :
{{"compris": 1, "compris_muet": 0.5, "attente_coherente": 1, "premiere_preuve": 1.0, "flou_2s": "", "manque_5s": "", "correction": "", "a_changer": "rien", "criteres": [1, 1, 1, 0.5, 1], "contradiction": ""}}
Puis arrête-toi."""

# ---------- lancer un juge ----------

def _compter_appel():
    """3.21 : un appel au modèle de plus (outils/temps.py le note avec le temps de l'étape)"""
    try:
        import temps; temps.appel()
    except Exception: pass

def juger_par_clap(compte, vid, texte, dossier=None):
    _compter_appel()
    import urllib.error, urllib.request
    jeton, port = os.environ.get('CLAP_JETON', ''), os.environ.get('CLAP_PORT', '4317')
    q = {'compte': compte, 'video': vid, 'consigne': texte}
    if dossier: q['dossier'] = str(dossier)
    req = urllib.request.Request(f'http://127.0.0.1:{port}/api/juge-debut', data=json.dumps(q).encode('utf-8'), method='POST',
                                 headers={'x-clap-jeton': jeton, 'content-type': 'application/json'})
    try:
        # 3.29 : jamais par le proxy de l'ordinateur (réseau d'entreprise) : Clap est sur cet ordinateur, le proxy ne le voit pas
        with urllib.request.build_opener(urllib.request.ProxyHandler({})).open(req, timeout=3600) as r: j = json.loads(r.read().decode('utf-8') or '{}')
    except urllib.error.HTTPError as e:
        try: j = json.loads(e.read().decode('utf-8'))
        except Exception: j = {'erreur': f'erreur {e.code}'}
    except Exception as e: return f'le serveur de Clap ne répond pas ({e})'
    DERNIER['texte'] = str(j.get('texte') or '')   # 3.29 : le mot de fin du juge, quand le serveur le donne (voir lire_rapport)
    return j.get('erreur')

def juger_a_la_main(texte, dossier=None):
    """Copie personnelle du vendeur, sans serveur : le juge est lancé directement, sans recherche web. Avec dossier : dans ce
    dossier vide, hors de Clap (il ne lit ni les consignes de Clap, ni les fichiers de la vidéo)."""
    _compter_appel()
    import subprocess
    c = shutil.which('claude') or shutil.which('claude.cmd')
    if not c: return 'Claude introuvable pour juger'
    env = dict(os.environ); env.pop('ANTHROPIC_API_KEY', None); env.pop('ANTHROPIC_AUTH_TOKEN', None)
    args = ['--strict-mcp-config', '--disallowedTools', 'WebSearch,WebFetch,Bash'] if dossier else ['--disallowedTools', 'WebSearch,WebFetch']
    r = subprocess.run([c, '-p', '--permission-mode', 'acceptEdits', *args], input=texte, text=True,
                       encoding='utf-8', cwd=str(dossier or RACINE), capture_output=True, timeout=3600, env=env)
    DERNIER['texte'] = r.stdout or ''
    return None if r.returncode == 0 else (r.stderr or r.stdout or 'le juge s’est arrêté')[-300:]

DERNIER = {'texte': ''}   # 3.29 : le mot de fin du dernier juge appelé (son rapport s'y trouve quand il n'a pas pu écrire son fichier)

def appeler(compte, vid, texte, dossier=None):
    DERNIER['texte'] = ''
    return juger_par_clap(compte, vid, texte, dossier) if os.environ.get('CLAP_JETON') else juger_a_la_main(texte, dossier)

def json_dans(texte, cles=()):
    """3.29 : le premier objet JSON d'un texte (avec « cles » : le premier qui a l'une de ces clés). Un juge entoure parfois son
    rapport de ``` ou d'une phrase : avant, ce rapport-là était perdu et tout le jugement (jusqu'à trois appels) avec lui.
    None s'il n'y en a pas."""
    texte = str(texte or ''); lecteur = json.JSONDecoder(); i = texte.find('{')
    while i >= 0:
        try:
            j, _ = lecteur.raw_decode(texte[i:])
            if isinstance(j, dict) and (not cles or any(k in j for k in cles)): return j
        except ValueError: pass
        i = texte.find('{', i + 1)
    return None

def lire_rapport(f, debut, cles=()):
    """le rapport du juge : le fichier demandé ; sinon (3.29) un autre fichier qu'il a écrit dans son dossier vide (un autre nom
    que celui demandé), sinon son mot de fin. Jamais un fichier d'avant cet appel ; avec « cles », jamais un objet qui n'a
    aucune des clés du rapport attendu."""
    f = pathlib.Path(f); L = [f]
    if f.parent.name.startswith('clap-aveugle-'):   # ce dossier ne contient que ses images et son rapport
        try: L += sorted((x for x in f.parent.iterdir() if x != f and x.is_file() and x.suffix.lower() in ('.json', '.txt', '.md', '')),
                         key=lambda x: -x.stat().st_mtime)
        except OSError: pass
    for x in L:
        try:
            if not x.exists() or x.stat().st_mtime < debut - 1: continue
            j = json_dans(lire_texte(x), cles)
            if j is not None: return j
        except Exception: pass
    return json_dans(DERNIER.get('texte'), cles)

REDIS = ('\n\nTon rapport précédent n’a pas pu être lu. Écris seulement l’objet JSON demandé, sans rien avant ni après (ni phrase, ni ```), '
         'dans le fichier demandé.')

def demander(compte, vid, texte, dossier, sortie, cles=(), dire=print):
    """3.29 : appelle un juge et lit son rapport. S'il a répondu sans rapport lisible, on le lui redemande une fois, pas plus
    (avant, un seul rapport mal écrit faisait perdre tout le jugement : jusqu'à trois appels). Un juge qui n'a pas pu
    répondre (erreur) n'est pas rappelé ici : c'est Clap qui décide quand réessayer. Rend (rapport ou None, erreur ou None)."""
    err = None
    for essai in range(2):
        debut = time.time()
        err = appeler(compte, vid, texte + (REDIS if essai else ''), dossier)
        j = lire_rapport(sortie, debut, cles)
        if j or err: return j, err
        if not essai: dire('  son rapport ne se lit pas : je le lui redemande une fois…')
    return None, err

def ici(f):
    """3.29 : un fichier du dossier vide du juge se donne par son nom seul. Le juge travaille dans ce dossier ; son chemin
    complet, écrit autrement par Windows (nom court « JEANPI~1 ») ou par le Mac (/var et /private/var), lui était refusé."""
    return f'« {pathlib.Path(f).name} », dans ton dossier de travail'

def dossier_aveugle():
    """un dossier vide, hors de Clap (le dossier temporaire de l'ordinateur), pour un juge qui ne doit rien savoir"""
    return pathlib.Path(tempfile.mkdtemp(prefix='clap-aveugle-'))

# ---------- la note et la décision ----------

ENVIE_MIN = 0.6          # 3.21 : l'envie de rester (0 à 1) à partir de laquelle le spectateur s'est vraiment arrêté

def envie(rep):
    """l'envie de rester d'un spectateur, de 0 à 1 : la moyenne de 2 s et de 5 s (échelle de 0 à 4) ; une réponse d'avant
    (reste_2s / reste à 0 ou 1) compte comme 0 ou 4"""
    if not isinstance(rep, dict): return 0.0
    if rep.get('envie_2s') is not None or rep.get('envie_5s') is not None:
        a, b = nombre(rep.get('envie_2s'), nombre(rep.get('envie_5s'))), nombre(rep.get('envie_5s'), nombre(rep.get('envie_2s')))
        # partir avant 2 s, c'est partir : la suite ne compte plus
        if a <= 0: b = 0
        return round(max(0.0, min(4.0, (a + b) / 2)) / 4, 3)
    return 1.0 if nombre(rep.get('reste')) >= 1 and nombre(rep.get('reste_2s'), 1) >= 1 else 0.0

def compter(criteres, arret):
    """la note sur 10, recalculée ici : 2 points par critère ; depuis 3.21, l'envie de rester (0 à 1) la retient en dessous
    de ENVIE_MIN (une note qui monte et descend avec l'envie, au lieu de tomber à 0 sur un seul « je passe »)"""
    try: c = [min(1.0, max(0.0, float(x))) for x in criteres][:5]
    except Exception: return 0.0
    if len(c) < 5: return 0.0
    try: a = max(0.0, min(1.0, float(arret)))
    except Exception: return 0.0
    k = 1.0 if a >= ENVIE_MIN else a / ENVIE_MIN
    return round(2 * sum(c) * k, 1)

def nombre(x, defaut=0.0):
    try: return float(x)
    except Exception: return defaut

def valide(j):
    """3.21 : un début est validé quand le spectateur avec les mots reste, comprend le sujet, attend ce que la vidéo va donner, et
    que la note atteint 8 ; une contradiction vérifiable le refuse toujours. Un jugement d'avant 3.21 : sa note seule."""
    if not isinstance(j, dict): return False
    if 'compris' not in j: return nombre(j.get('note')) >= NOTE_MIN
    return (nombre(j.get('note')) >= NOTE_MIN and nombre(j.get('arret')) >= ENVIE_MIN and nombre(j.get('compris')) >= 0.5
            and nombre(j.get('attente_coherente')) >= 0.5 and not str(j.get('contradiction') or '').strip())

def rang(j):
    """pour comparer deux montages : validé d'abord, puis la note, puis la compréhension"""
    return (1 if valide(j) else 0, nombre(j.get('note')), nombre(j.get('compris')), nombre(j.get('attente_coherente')))

DATE_320 = '2026-12-12'   # comme outils/verifier.py : le vrai début se juge pour les vidéos créées depuis 3.20

def a_juger(v, d, V):
    """3.27 : le contrôleur (outils/verifier.py) demande un jugement de cette vidéo-là : vrai pour une vidéo créée depuis 3.20,
    écrite avec ses accroches, rendue, et dont le début n'a pas été jugé, ou a été jugé sur un montage d'avant"""
    if str(v.get('cree') or '') < DATE_320 or not (d / 'accroches.json').exists() or not V.exists(): return False
    return jugement(d, V)[1] is not None

def jugement(d, V):
    """(jugement, None) si le début de cette vidéo-là a été jugé, sinon (None, la raison)"""
    f = d / 'debut-jugement.json'
    if not f.exists(): return None, 'le vrai début n’a pas été jugé : lance outils/juge_debut.py une fois la vidéo rendue'
    try: j = json.loads(lire_texte(f))
    except Exception: return None, 'debut-jugement.json illisible : refais juger le début (outils/juge_debut.py)'
    if j.get('empreinte') != empreinte(V): return None, 'la vidéo a été refaite depuis le jugement du début : refais-le juger (outils/juge_debut.py)'
    return j, None

# ---------- les deux façons de juger (sans rien écrire dans la vidéo : outils/juge_stabilite.py s'en sert aussi) ----------

def infos(compte, vid):
    base = comptes.dossier(compte); e = json.loads(lire_texte(base / 'etat.json'))
    v = (e.get('videos') or {}).get(vid)
    if v is None: sys.exit(f'La vidéo « {vid} » n’existe pas dans la chaîne « {compte} ».')
    d = base / 'videos' / vid; V = fichier_video(base, v, d)
    if not V.exists(): sys.exit('La vidéo n’est pas encore rendue : fais d’abord le rendu final, puis fais juger son début.')
    return base, v, d, V

def accroche_choisie(v):
    A = v.get('accroches') or []; i = v.get('accroche_choisie')
    return A[i] if isinstance(i, int) and 0 <= i < len(A) and isinstance(A[i], dict) else {}

def est_sans_voix(v):
    return bool(v.get('sans_voix')) or (v.get('style') in ('echappe', 'course', 'descente', 'illusion', 'decoupe', 'pixels', 'combat'))

def promesse(v, d):
    """ce que la vidéo veut faire comprendre : l'accroche choisie, le texte à l'écran, la fin écrite avant (accroches.json)"""
    a = accroche_choisie(v)
    fin = ''
    try:
        j = json.loads(lire_texte(d / 'accroches.json'))
        if isinstance(j, dict): fin = str(j.get('fin') or '')
    except Exception: pass
    import profils_debut
    pr = profils_debut.profil(v.get('style') or '')
    return {k: x for k, x in {'titre': v.get('titre'), 'style': v.get('style'), 'premiere_phrase': a.get('texte'), 'image_voulue': a.get('image'),
            'texte_ecran': a.get('ecran'), 'fin': fin, 'promesse': v.get('promesse'),
            'ce_que_ce_style_montre_au_debut': pr['debut'], 'ce_qui_doit_suivre_avant_5s': pr['suite']}.items() if x}

def juger_ancien(compte, vid, d, v, V):
    """le juge d'avant 3.21 (un passage), comme avant : lancé depuis le dossier de Clap, il reçoit le texte à l'écran voulu.
    Sa planche et son rapport vont dans controle/ sous un autre nom, puis sont effacés : rien de la vidéo ne change."""
    C = d / 'controle'; C.mkdir(exist_ok=True)
    img, sortie = C / 'stabilite-ancien.jpg', C / 'stabilite-ancien.json'
    try:
        if not planche(V, d, TEMPS_ANCIEN, nom=img.name): return None, 'images du début introuvables'
        dv = f'donnees/comptes/{compte}/videos/{vid}'; debut = time.time()
        err = appeler(compte, vid, consigne_ancienne(compte, vid, d, mots_du_debut(d), str(accroche_choisie(v).get('ecran') or ''), est_sans_voix(v),
                                                      image=f'{dv}/controle/{img.name}', sortie=f'{dv}/controle/{sortie.name}'))
        j = lire_rapport(sortie, debut, ('criteres',))
        if not j or not isinstance(j.get('criteres'), list): return None, err or 'pas de rapport'
        return {'note': compter(j.get('criteres') or [], j.get('arret', 0)), 'arret': j.get('arret', 0), 'ressenti': str(j.get('ressenti') or ''),
                'criteres': dict(zip(CRITERES, j.get('criteres') or [])), 'defaut': str(j.get('defaut') or ''),
                'a_changer': str(j.get('a_changer') or ''), 'mieux': str(j.get('mieux') or '')}, None
    finally:
        for f in (img, sortie):
            try: f.unlink()
            except OSError: pass

CLES_SPECTATEUR = ('vu', 'compris_a', 'attente', 'detail', 'gene', 'envie_2s', 'envie_5s', 'ressenti')

def juger_aveugle(compte, vid, d, v, V, dire=print):
    """3.21 : spectateur muet, spectateur avec les mots (séparés, dans des dossiers vides hors de Clap), puis relecteur"""
    import debut_mesures
    sans_voix = est_sans_voix(v)
    mots = mots_du_debut(d)
    try: mesures = debut_mesures.mesurer(d, v, V)
    except Exception as x: mesures = {'erreur': str(x)[:120]}
    reponses = {}
    for passage, M in (('muet', None), ('son', mots)):
        if passage == 'son' and sans_voix: reponses['son'] = dict(reponses.get('muet') or {}); continue
        T = dossier_aveugle()
        try:
            img = planche(V, d, TEMPS, dossier=T)
            if not img: return None, 'images du début introuvables'
            sortie = T / 'rapport.json'
            dire('  spectateur ' + ('sans le son' if passage == 'muet' else 'avec les mots') + '…')
            j, err = demander(compte, vid, consigne_spectateur(ici(img), ici(sortie), M, sans_voix), T, sortie, CLES_SPECTATEUR, dire)
            if not j: return None, err or f'le spectateur {passage} n’a pas rendu son rapport'
            reponses[passage] = {k: j.get(k) for k in CLES_SPECTATEUR}
        finally: shutil.rmtree(T, ignore_errors=True)
    T = dossier_aveugle()
    try:
        img = planche(V, d, TEMPS, dossier=T)
        if not img: return None, 'images du début introuvables'
        sortie = T / 'rapport.json'
        dire('  relecteur…')
        r, err = demander(compte, vid, consigne_relecteur(ici(img), ici(sortie), promesse(v, d), reponses['muet'], reponses['son'], mots, mesures, sans_voix), T, sortie, ('criteres',), dire)
        if not r or not isinstance(r.get('criteres'), list): return None, err or 'le relecteur n’a pas rendu son rapport'
    finally: shutil.rmtree(T, ignore_errors=True)
    # l'envie de rester à 2 s et à 5 s (un spectateur qui part à 3 s ne s'est pas vraiment arrêté), de 0 à 1
    arret = envie(reponses['son'])
    crit = r.get('criteres') or []
    a_changer = str(r.get('a_changer') or 'rien')
    sortie = {'version': 2, 'note': compter(crit, arret), 'arret': arret, 'ressenti': str(reponses['son'].get('ressenti') or ''),
              'criteres': dict(zip(CRITERES, crit)), 'compris': nombre(r.get('compris')), 'compris_muet': nombre(r.get('compris_muet')),
              'attente_coherente': nombre(r.get('attente_coherente')), 'premiere_preuve': r.get('premiere_preuve'),
              'flou_2s': str(r.get('flou_2s') or ''), 'manque_5s': str(r.get('manque_5s') or ''),
              'contradiction': str(r.get('contradiction') or ''), 'defaut': str(r.get('correction') or reponses['son'].get('gene') or ''),
              'a_changer': a_changer if a_changer in CHANGEMENTS else 'rien', 'mieux': str(r.get('correction') or ''),
              'spectateurs': reponses, 'mesures': mesures, 'limite': '' if sans_voix else LIMITE_SON}
    sortie['valide'] = valide(sortie)
    return sortie, None

# ---------- le meilleur montage gardé ----------

def historique(d):
    try: H = json.loads(lire_texte(d / 'versions' / 'historique.json'))
    except Exception: H = []
    return H if isinstance(H, list) else []

def ranger_version(d, V, j):
    """range ce montage (vidéo, plans, réglages, planche, couverture) dans versions/<n>/ avec son jugement ; garde le meilleur et
    les deux derniers. Rend le numéro de la version."""
    R = d / 'versions'; R.mkdir(exist_ok=True)
    H = historique(d)
    n = max([int(h.get('n') or 0) for h in H] + [0]) + 1
    X = R / str(n); X.mkdir(exist_ok=True)
    try:
        for f in FICHIERS_VERSION:
            src = V if f == 'video.mp4' else d / f
            if src.exists(): shutil.copy2(src, X / f)
    except OSError:
        # 3.29 : disque plein, fichier tenu par un autre programme : jamais une version à moitié rangée (elle pourrait revenir)
        shutil.rmtree(X, ignore_errors=True); raise
    H.append({'n': n, 'empreinte': j.get('empreinte'), 'note': j.get('note'), 'valide': valide(j), 'date': j.get('date'), 'force': bool(j.get('force')),
              'jugement': {k: j.get(k) for k in ('note', 'arret', 'compris', 'attente_coherente', 'contradiction', 'criteres', 'ressenti', 'defaut', 'a_changer', 'version') if k in j}})
    meilleur = max(H, key=lambda h: rang({**(h.get('jugement') or {}), 'note': h.get('note')}))
    garder = {meilleur['n']} | {h['n'] for h in H[-2:]}
    for h in H:
        if h['n'] not in garder: shutil.rmtree(R / str(h['n']), ignore_errors=True); h['range'] = False
    ecrire_json(R / 'historique.json', H, ensure_ascii=False, indent=1)
    return n

def meilleure_version(d, sauf=None):
    H = [h for h in historique(d) if h.get('n') != sauf and h.get('range', True) is not False and (d / 'versions' / str(h['n']) / 'video.mp4').exists()
         and not (h.get('jugement') or {}).get('contradiction')]   # une contradiction avec la voix ne revient jamais
    return max(H, key=lambda h: rang({**(h.get('jugement') or {}), 'note': h.get('note')})) if H else None

def restaurer(d, V, h):
    """remet la version h (vidéo, plans, réglages, planche, couverture) et son jugement, avec l'empreinte de la vidéo remise"""
    X = d / 'versions' / str(h['n'])
    for f in FICHIERS_VERSION:
        if (X / f).exists(): shutil.copy2(X / f, V if f == 'video.mp4' else d / f)
    j = dict(h.get('jugement') or {}); j.update({'empreinte': empreinte(V), 'date': time.strftime('%Y-%m-%d %H:%M'), 'restaure': h['n'], 'note': h.get('note')})
    try: j['tours'] = int(json.loads(lire_texte(d / 'debut-jugement.json')).get('tours') or 0)
    except Exception: j['tours'] = 1
    ecrire_json(d / 'debut-jugement.json', j, ensure_ascii=False, indent=1)
    return j

def main():
    a = sys.argv[1:]
    if '--compte' not in a or '--video' not in a: print(__doc__); sys.exit(1)
    compte, vid = a[a.index('--compte') + 1], a[a.index('--video') + 1]
    base, v, d, V = infos(compte, vid)
    if '--versions' in a:
        for h in historique(d): print(f"  version {h['n']} ({h.get('date')}) : {h.get('note')}/10{' validée' if h.get('valide') else ''}{'' if h.get('range', True) else ' (effacée)'}")
        return
    if '--si-besoin' in a and not a_juger(v, d, V):
        print('Le début de cette vidéo est déjà jugé (ou n’a pas à l’être).'); return
    if '--restaurer' in a:
        n = a[a.index('--n') + 1] if '--n' in a and a.index('--n') + 1 < len(a) else None
        h = (next((x for x in historique(d) if str(x.get('n')) == str(n) and x.get('range', True) is not False
                   and (d / 'versions' / str(x['n']) / 'video.mp4').exists()), None) if n else meilleure_version(d))
        if not h: sys.exit('Aucun montage gardé pour cette vidéo.' if not n else f'Le montage {n} n’est plus gardé.')
        if (h.get('jugement') or {}).get('contradiction'): sys.exit('Ce montage contredit la voix : il ne peut pas revenir.')
        restaurer(d, V, h); print(f"✅ Le montage {h['n']} est revenu ({h.get('note')}/10)."); return
    if not planche(V, d, TEMPS): sys.exit('⚠️ Je n’ai pas pu prendre les images du début (outils/moteur.py --reparer, puis recommence).')
    ancien = {}
    try: ancien = json.loads(lire_texte(d / 'debut-jugement.json'))
    except Exception: pass
    print('Deux spectateurs qui ne savent rien regardent le vrai début (sans le son, puis avec les mots), puis un relecteur compare…', flush=True)
    j, err = juger_aveugle(compte, vid, d, v, V)
    if not j: sys.exit(f'⚠️ Le juge n’a pas rendu son rapport ({err}). Relance-le une fois ; s’il échoue encore, dis-le dans le mot de fin.')
    tours = (int(ancien.get('tours') or 0) if isinstance(ancien, dict) else 0) + 1
    sortie = {'empreinte': empreinte(V), 'date': time.strftime('%Y-%m-%d %H:%M'), 'tours': tours, **j}
    if '--garder-celle-ci' in a: sortie['force'] = True
    ecrire_json(d / 'debut-jugement.json', sortie, ensure_ascii=False, indent=1)
    try: n = ranger_version(d, V, sortie)
    except OSError as x:
        # 3.29 : le jugement est écrit et il compte ; seul ce montage n'a pas pu être mis de côté. L'outil ne s'arrête plus en
        # erreur pour ça (la vidéo attendait alors un jugement qu'elle avait déjà), et aucun ancien montage n'est remis
        n = None
        print(f'  (ce montage n’a pas pu être mis de côté : {type(x).__name__}, le disque est peut-être plein ; le jugement, lui, est bien noté)')
    s = sortie['spectateurs']
    print(f"  {sortie['note']}/10 — compris {sortie['compris']} (sans le son : {sortie['compris_muet']}), attente {sortie['attente_coherente']}")
    print(f"  sans le son : « {s.get('muet', {}).get('vu', '')} » — avec les mots : « {s.get('son', {}).get('vu', '')} »")
    m = sortie.get('mesures') or {}
    mp = m.get('mot_porteur') if isinstance(m.get('mot_porteur'), dict) else None
    if mp:
        # 3.29 : un mot ni dit ni écrit n'a pas de temps (t = None) ; l'afficher arrêtait l'outil en erreur après un jugement réussi
        quand = f"à {mp['t']:.2f} s".replace('.', ',') if isinstance(mp.get('t'), (int, float)) else 'ni dit, ni écrit avant 5 s'
        print(f"  le mot qui donne le sens : « {mp.get('mot', '')} » {quand}")
    meilleur = meilleure_version(d, sauf=n) if n is not None else None
    # 3.27 : lancé par le contrôleur (--si-besoin), il juge sans jamais remettre un ancien montage : la vidéo a pu être remontée
    # à la demande du client (une autre musique, une voix choisie), et ce choix-là ne se défait pas dans son dos
    if meilleur and not sortie.get('force') and '--si-besoin' not in a and rang({**(meilleur.get('jugement') or {}), 'note': meilleur.get('note')}) > rang(sortie):
        restaurer(d, V, meilleur)
        print(f"↩️  Ce montage est moins bon que le montage {meilleur['n']} ({meilleur.get('note')}/10{', validé' if meilleur.get('valide') else ''}) : "
              f"je remets le meilleur (vidéo, plans et réglages). S’il corrigeait une vraie faute, refais juger avec --garder-celle-ci.")
        return
    if sortie['valide']: print('✅ Le début est compris et donne envie de rester.')
    else:
        print(f"⚠️ Début à améliorer ({sortie['note']}/10) : {sortie['defaut']} À changer : {sortie['a_changer']}. {sortie['mieux']}")
        if sortie['flou_2s']: print(f"   Flou à 2 s : {sortie['flou_2s']}")
        print('   Change une seule chose qui ne coûte rien (l’image 0, le texte à l’écran, le moment où chaque chose arrive), refais le rendu et refais juger.'
              + (f' ({tours} jugements : au prochain, la vidéo continue et la remarque va au contrôleur.)' if tours >= TOURS_MAX - 1 else ''))

if __name__ == '__main__':
    import temps   # 3.21 : le temps de cette étape est noté (outils/temps.py)
    temps.mesurer('juge:debut', main)
