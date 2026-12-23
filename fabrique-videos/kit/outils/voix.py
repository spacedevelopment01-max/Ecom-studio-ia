#!/usr/bin/env python3
"""Fabrique la voix d'une vidéo chez ElevenLabs, ou avec la voix gratuite (outils/voix_libre.py) quand la voix de la chaîne
en est une (son dossier voix/<id>/voix.json dit « qwen ») : même commande, prix 0, rien n'est envoyé à ElevenLabs.

  python3 outils/voix.py donnees/comptes/<compte>/videos/<id>  -> affiche seulement le prix estimé, ne dépense rien
  python3 outils/voix.py donnees/comptes/<compte>/videos/<id> --oui -> fabrique la voix (payant)
  python3 outils/voix.py <dossier> --oui --phrases 5,9 -> voix gratuite seulement : relit ces phrases-là, garde les autres telles quelles
  python3 outils/voix.py <dossier> --oui --pilote      -> pilote automatique : refuse si le plafond du mois est dépassé
  python3 outils/voix.py --credits                      -> lit les crédits ElevenLabs restants et les écrit dans donnees/credits.json (gratuit)
  python3 outils/voix.py --voix-du-compte [--json]      -> liste les voix de sa bibliothèque ElevenLabs, avec leur langue et
                                                        « extrait gratuit » quand ElevenLabs en fournit un (gratuit)
  python3 outils/voix.py --extraits <compte> --ids <id1,id2,id3>
                                                     -> range l'extrait d'écoute GRATUIT fourni par ElevenLabs pour chaque voix
                                                        (le « preview_url » de la bibliothèque) dans donnees/comptes/<compte>/voix/<id>/extrait.mp3,
                                                        et affiche la liste en JSON. Une voix sans extrait gratuit est marquée
                                                        « extrait_payant » : rien n'est fabriqué (un extrait fait sur mesure se
                                                        paie, environ 0,03 €, et attend l'accord de l'utilisateur)
  python3 outils/voix.py --dessiner <compte> --description "<la voix en mots>" --texte "<phrase d'essai, 100 à 300 car.>" [--prix <accordé>] --oui
                                                     -> 3.01 : crée 3 voix d'après la description (ElevenLabs, payant : la phrase
                                                        d'essai se compte une fois), rangées dans voix/d-<lot>-<n>/ ; affiche la liste en JSON
  python3 outils/voix.py --garder <compte> --id d-<lot>-<n> [--nom "<Nom>"]
  python3 outils/voix.py --mes-voix                     -> ses voix personnelles ElevenLabs (celles qui prennent une place)
  python3 outils/voix.py --retirer <id>                 -> retire une voix personnelle de sa bibliothèque (à sa demande)
                                                     -> la voix gardée entre dans sa bibliothèque ElevenLabs (gratuit) ; JSON de sa fiche
  python3 outils/voix.py --bibliotheque [--langue fr] [--genre femme|homme] [--usage conteur|discussion|…] [--depuis <n>]
                                                     -> 3.21 : les voix de la bibliothèque publique d'ElevenLabs, dans la langue de la
                                                        chaîne, en clair et en français, avec leur extrait gratuit (lecture seule,
                                                        gratuit ; gardées 24 h dans donnees/elevenlabs-bibliotheque.json)
  python3 outils/voix.py --ajouter-bibliotheque <compte> --voix <id> [--nom "<Nom>"]
                                                     -> 3.21 : le client a choisi cette voix : elle entre dans sa bibliothèque
                                                        ElevenLabs (gratuit : c'est la lecture d'une vidéo qui se paie) ; JSON de sa fiche

Narration : le dossier contient texte_joue.txt (texte avec indications de jeu entre crochets).
Sketch à plusieurs voix : le dossier contient dialogue.json = [{"voix": "<id>", "texte": "[indication] réplique"}, …] ;
il est envoyé par morceaux de 7 répliques (au-delà, le modèle mélange et répète) puis recollé dans voix.mp3.
Options : --voix <id>, --modele <modèle> (par défaut : reglages.json du dossier de la vidéo, sinon du compte, sinon du kit).
La clé se lit dans la variable ELEVENLABS_API_KEY ou dans donnees/cle-elevenlabs.txt (rangée par la page) ; elle n'est jamais affichée.

Garde-fous (avant tout appel payant, sans rien appeler) : la voix d'une vidéo ne se paie JAMAIS si le moteur vidéo ne sait pas
rendre une vidéo sur cet ordinateur (contrôle gratuit d'outils/moteur.py), ni si cette vidéo a déjà sa voix payée (voix.mp3 dans
son dossier : une nouvelle voix accordée suppose d'avoir rangé l'ancienne dans ancien-<date>/). Les extraits de voix de la mise
en route (donnees/comptes/<compte>/voix/<id>/) n'ont pas besoin du moteur.
"""
import json, os, sys, time, urllib.request, urllib.error, http.client, pathlib, subprocess, shutil

RACINE = pathlib.Path(__file__).resolve().parent.parent
sys.path.insert(0, str(RACINE / 'outils'))
import systeme
API = 'https://api.elevenlabs.io/v1'
def compte_de(dossier):
    # donnees/comptes/<compte>/videos/<id> -> donnees/comptes/<compte>
    return pathlib.Path(dossier).resolve().parent.parent
def reglages(dossier=None):
    # la vidéo (reglages.json dans son dossier, ex. une traduction avec une autre voix) passe avant le compte, puis le kit
    r = {}
    for p in reversed(([pathlib.Path(dossier) / 'reglages.json', compte_de(dossier) / 'reglages.json'] if dossier else []) + [RACINE / 'donnees' / 'reglages.json']):
        if p.exists(): r.update(json.loads(systeme.lire_texte(p)))
    return r
def cle():
    # La clé : la variable ELEVENLABS_API_KEY, ou le fichier rangé par la page (donnees/cle-elevenlabs.txt). Jamais affichée.
    c = os.environ.get('ELEVENLABS_API_KEY')
    if not c:
        f = RACINE / 'donnees' / 'cle-elevenlabs.txt'
        c = f.read_text(encoding='utf-8').strip() if f.exists() else ''
    if not c: print("Clé ElevenLabs absente : l'utilisateur la colle dans la page (Coulisses › Argent et clés)."); sys.exit(2)
    # (quatrième relecture) une clé collée avec un caractère inattendu (lettre accentuée, espace insécable, guillemet courbe)
    # faisait planter l'envoi après la pose de la marque « paiement en route » : la voix suivante était bloquée pour rien.
    # Refusée ici, avant tout appel et toute marque : rien n'est parti, rien n'est payé.
    if not all(33 <= ord(x) < 127 for x in c):
        print("Clé ElevenLabs illisible : elle contient un caractère inattendu. Recolle-la dans la page (Coulisses › Argent et clés). Rien n'est payé."); sys.exit(2)
    return c
# 3.03 : « Arrêter » ne coupe jamais une voix payée en route. Pendant chaque appel payant (et l'écriture de ce qu'il rend),
# donnees/paiements/<pid>.json dit au serveur quelle demande paie : il attend la fin avant d'arrêter le travail.
from contextlib import contextmanager
def arretee(compte):
    """vrai si l'utilisateur a arrêté la demande pour laquelle on travaille (CLAP_DEMANDE) : alors on ne paie plus rien"""
    ici = os.environ.get('CLAP_DEMANDE')
    if not ici or not compte: return False
    try: e = json.loads(systeme.lire_texte(pathlib.Path(compte) / 'etat.json'))
    except Exception: return False
    d = next((x for x in e.get('demandes') or [] if x.get('id') == ici), None)
    return bool(d) and d.get('statut') in ('arretee', 'annulee')
@contextmanager
def paiement(compte=None):
    F = RACINE / 'donnees' / 'paiements'; f = F / f'{os.getpid()}.json'
    try:
        F.mkdir(parents=True, exist_ok=True)
        f.write_text(json.dumps({'pid': os.getpid(), 'demande': os.environ.get('CLAP_DEMANDE', ''), 'depuis': time.time()}), encoding='utf-8')
    except OSError: pass
    # la marque est posée AVANT de relire l'état : soit le serveur la voit (et attend la fin du paiement pour arrêter), soit on voit
    # ici que la demande est arrêtée (et rien n'est payé)
    if arretee(compte):
        f.unlink(missing_ok=True)
        print("Travail arrêté par l'utilisateur : rien n'est payé."); sys.exit(5)
    try: yield
    finally: f.unlink(missing_ok=True)
REFUS_NET = False   # 3.29 : vrai quand le dernier appel raté a été refusé par ElevenLabs lui-même (rien n'a été compté)
def appel(chemin, corps=None):
    global REFUS_NET
    # 3.29 : tant que l'appel n'est pas parti, rien n'a pu être compté. Une clé absente arrête l'outil ici (cle(), code 2) :
    # REFUS_NET le dit, et la marque d'un appel payant ne reste pas. Avant, elle restait alors que rien n'était parti, et la
    # suite disait à tort « un premier appel est resté sans réponse, peut-être déjà compté ».
    REFUS_NET = True
    c = cle()
    REFUS_NET = False
    req = urllib.request.Request(API + chemin, data=json.dumps(corps).encode() if corps is not None else None,
                                 method='POST' if corps is not None else 'GET', headers={'xi-api-key': c, 'Content-Type': 'application/json'})
    try: return urllib.request.urlopen(req, timeout=300).read()
    except urllib.error.HTTPError as e:
        msg = e.read()[:400].decode(errors='ignore')
        if e.code == 404 or 'voice_not_found' in msg:
            print("Cette voix n'est pas sur le compte de l'utilisateur. Liste ses voix : python3 outils/voix.py --voix-du-compte, "
                  "ou ajoute-la depuis la bibliothèque d'ElevenLabs (site ElevenLabs › Voices › Library).")
        elif e.code == 401: print("La clé ElevenLabs est refusée : l'utilisateur la recolle dans Coulisses › Argent et clés.")
        elif e.code == 402 or 'quota' in msg: print("Crédits ElevenLabs épuisés : l'utilisateur doit recharger son compte.")
        elif 'voice_limit' in msg or 'custom voices' in msg: print("Ta bibliothèque ElevenLabs est pleine : retire une voix que tu n'utilises plus sur elevenlabs.io (Voices), puis garde celle-ci.")
        else: print('ElevenLabs a refusé :', e.code, msg)
        REFUS_NET = 400 <= e.code < 500
        print("Ne pas relancer tout seul : demander à l'utilisateur."); sys.exit(3)
    except (urllib.error.URLError, OSError) as e:
        # 2.94 : connexion coupée ou réponse trop lente. Pour un appel payant, ElevenLabs a peut-être déjà compté la voix
        print("ElevenLabs n'a pas répondu (connexion coupée ou trop lente)"
              + (" : la voix a peut-être déjà été comptée sur ton compte ElevenLabs." if corps is not None else '.'), str(e)[:200])
        print("Ne pas relancer tout seul : demander à l'utilisateur."); sys.exit(3)
    except http.client.HTTPException as e:
        # 3.29 : la réponse coupée pendant sa lecture (IncompleteRead) finissait sur une trace d'erreur illisible. C'est une
        # coupure comme une autre : une phrase, et REFUS_NET reste faux (pour un appel payant, la marque reste : ElevenLabs a pu
        # compter la voix)
        print("ElevenLabs n'a pas répondu jusqu'au bout (réponse coupée en route)"
              + (" : la voix a peut-être déjà été comptée sur ton compte ElevenLabs." if corps is not None else '.'), (type(e).__name__ + ' ' + str(e))[:200])
        print("Ne pas relancer tout seul : demander à l'utilisateur."); sys.exit(3)

# 3.29 : un appel payant coupé en route (ordinateur éteint, disque plein, ElevenLabs qui ne répond pas à temps) ne laissait aucune
# trace : la même demande, reprise toute seule, pouvait payer la voix une deuxième fois. Avant chaque appel payant d'une voix,
# une marque est écrite dans le dossier ; elle n'est retirée qu'une fois le son enregistré, ou quand ElevenLabs a refusé net
# (rien de compté). Tant qu'elle est là, ni cet outil ni Clap ne paient de nouveau : seul un nouveau « Je paie la voix » du client
# (son accord écrit, donné en sachant qu'un premier appel a pu être compté) la retire.
MARQUE_PAIEMENT = 'paiement_en_route.json'
def appel_paye(dossier, chemin, corps, f):
    """l'appel payant d'une voix : rien n'est appelé si la marque ne peut pas s'écrire (disque plein, dossier protégé)"""
    global REFUS_NET
    # 3.29 : l'adresse appelée se vérifie avant de poser la marque. Un identifiant de voix avec une espace, un accent ou un signe
    # (une voix mal rangée dans les réglages) faisait refuser l'adresse par Python lui-même, sur une trace d'erreur, et la marque
    # restait alors que rien n'était parti. Rien n'est appelé, rien n'est marqué. (Une clé absente : voir appel().)
    import re
    if not re.fullmatch(r'(/[A-Za-z0-9_-]+)+', str(chemin)):
        print("L'identifiant de cette voix n'est pas celui d'une voix ElevenLabs (« " + str(chemin).rsplit('/', 1)[-1][:60] + " ») : je n'appelle pas "
              "ElevenLabs. Rien n'a été dépensé. La voix est à choisir de nouveau dans Clap (Coulisses › Tes vidéos › La voix). "
              "Ne pas relancer tout seul : demander à l'utilisateur.")
        sys.exit(3)
    m = pathlib.Path(dossier) / MARQUE_PAIEMENT
    try: m.write_text(json.dumps({'demande': os.environ.get('CLAP_DEMANDE', ''), 'le': time.strftime('%Y-%m-%dT%H:%M:%S'), 'fichier': pathlib.Path(f).name}), encoding='utf-8')
    except OSError as x:
        print("Je ne peux rien écrire dans le dossier de cette voix (" + str(x)[:160] + ") : je n'appelle pas ElevenLabs. Rien n'a été dépensé. "
              "Ne pas relancer tout seul : demander à l'utilisateur.")
        sys.exit(3)
    try: return appel(chemin, corps)
    except SystemExit:
        if REFUS_NET: fin_paiement(dossier)   # refusé par ElevenLabs lui-même, ou jamais parti (clé absente) : rien n'a été compté
        raise
def fin_paiement(dossier):
    try: (pathlib.Path(dossier) / MARQUE_PAIEMENT).unlink(missing_ok=True)
    except OSError: pass
def paiement_sans_reponse(dossier):
    """vrai si un appel payant de ce dossier est resté sans suite (son son n'est pas arrivé sur le disque)"""
    m = pathlib.Path(dossier) / MARQUE_PAIEMENT
    if not m.exists(): return False
    try:
        nom = json.loads(m.read_text(encoding='utf-8')).get('fichier') or ''
        g = pathlib.Path(dossier) / pathlib.Path(nom).name
        if nom and g.is_file() and g.stat().st_size > 1000: fin_paiement(dossier); return False   # le son est bien arrivé : la marque est restée par accident
    except (OSError, ValueError, AttributeError): pass
    return True
APPEL_SANS_REPONSE = ("Un premier appel à ElevenLabs pour cette voix est resté sans réponse : ElevenLabs l'a peut-être déjà compté. "
                      "Je ne paie pas une deuxième fois. Rien de plus n'a été dépensé. Ne pas relancer tout seul : demander à l'utilisateur.")

def fiche(v):
    """Une voix de la bibliothèque, en clair : identifiant, nom, langue, description et adresse de l'extrait gratuit."""
    lab = v.get('labels') or {}
    langue = lab.get('language') or ((v.get('fine_tuning') or {}).get('language')) or ''
    desc = v.get('description') or ', '.join(str(x) for k, x in lab.items() if k in ('descriptive', 'description', 'use_case', 'age', 'gender', 'accent') and x)
    return {'id': v['voice_id'], 'nom': v.get('name', ''), 'langue': langue, 'description': desc or '', 'preview_url': v.get('preview_url') or None,
            'categorie': v.get('category')}

def telecharger(url, f):
    """L'extrait gratuit d'ElevenLabs (lecture seule, rien n'est facturé). La clé n'est envoyée qu'aux adresses d'ElevenLabs."""
    from urllib.parse import urlparse
    h = urlparse(url).hostname or ''
    entetes = {'xi-api-key': cle()} if h == 'elevenlabs.io' or h.endswith('.elevenlabs.io') else {}
    b = urllib.request.urlopen(urllib.request.Request(url, headers=entetes), timeout=60).read()
    if len(b) < 1000: raise ValueError('fichier vide')
    f.parent.mkdir(parents=True, exist_ok=True); f.write_bytes(b)

def plafond(dossier, prix):
    # Pilote automatique : l'utilisateur a autorisé par écrit un plafond de dépense par mois pour ce compte.
    c = compte_de(dossier)
    try: p = json.loads(systeme.lire_texte(c / 'etat.json')).get('pilote') or {}
    except Exception: p = {}
    if not p.get('actif'): print("Le pilote automatique n'est pas activé sur ce compte : pas de voix sans l'accord de l'utilisateur."); sys.exit(4)
    mois = time.strftime('%Y-%m')
    dep = c / 'depenses.json'
    try: deja = sum(d.get('euros_estimes', 0) for d in json.loads(systeme.lire_texte(dep)) if str(d.get('date', '')).startswith(mois)) if dep.exists() else 0
    except Exception:
        # 2.94 : un relevé illisible ne vaut jamais « 0 € dépensé » (le plafond serait dépassé sans le savoir)
        print("Je ne peux pas relire les dépenses de ce mois : pas de voix payée par le pilote. Rien n'a été dépensé : demander à l'utilisateur."); sys.exit(4)
    if deja + prix > float(p.get('plafond_mois', 0)):
        print(f"Plafond du pilote atteint : {deja:.2f} € déjà dépensés ce mois-ci, plafond {float(p.get('plafond_mois', 0)):.2f} €. "
              "Rien n'a été dépensé : demander à l'utilisateur."); sys.exit(4)
    print(f"Dans le plafond du pilote : {deja:.2f} € + {prix:.2f} € sur {float(p.get('plafond_mois', 0)):.2f} € ce mois-ci.")

def reste_a_payer(dossier, morceaux, tarif):
    """3.29 : le prix de ce qui reste vraiment à payer d'une voix en morceaux. Un morceau déjà reçu (et déjà noté dans les
    dépenses) ne se compte pas une deuxième fois : à la reprise d'une longue voix coupée en route, le plafond du pilote
    ajoutait le prix entier aux morceaux déjà payés, et refusait à tort près du plafond. `morceaux` = [(fichier, caractères)]."""
    return sum(n for f, n in morceaux if not (f.exists() and f.stat().st_size > 1000)) / 1000 * tarif

def garde_fous(dossier, gratuite=False):
    """Avant de payer : rien n'est appelé si la vidéo ne pourra pas être montée, ou si sa voix est déjà payée."""
    dossier = pathlib.Path(dossier).resolve()
    # 3.29 : un appel payant resté sans réponse ne se refait jamais tout seul (voir appel_paye) ; une voix déjà arrivée passe avant
    sans_reponse = not gratuite and not ((dossier / 'voix.mp3').exists() and (dossier / 'voix.mp3').stat().st_size > 1000) and paiement_sans_reponse(dossier)
    if sans_reponse: print(APPEL_SANS_REPONSE); sys.exit(3)
    if dossier.parent.name == 'voix':   # un extrait de voix de la mise en route : pas de montage derrière
        # 3.29 : un extrait payant déjà reçu ne se repaie pas (la même demande relancée après une coupure le payait deux fois)
        if not gratuite and (dossier / 'voix.mp3').exists() and (dossier / 'voix.mp3').stat().st_size > 1000:
            print("Cet extrait est déjà payé (voix.mp3) : je ne le repaie pas. Rien n'a été dépensé. Sers-toi de cet extrait.")
            sys.exit(6)
        return
    if gratuite and (dossier / 'voix.mp3').exists() and (dossier / 'voix.mp3').stat().st_size > 1000:
        print("Cette vidéo a déjà sa voix (voix.mp3). Monte-la avec elle (outils/prepare.py puis outils/rendu.py), ou, pour la refaire, range "
              "d'abord l'ancienne dans ancien-<date>/ : seules les phrases changées dans texte_joue.txt seront relues.")
        sys.exit(6)
    if (dossier / 'voix.mp3').exists() and (dossier / 'voix.mp3').stat().st_size > 1000:
        print("Cette vidéo a déjà sa voix payée (voix.mp3) : je ne la repaie pas. Rien n'a été dépensé. Monte-la avec cette voix "
              "(outils/prepare.py puis outils/rendu.py). Pour une nouvelle voix accordée, range d'abord l'ancienne dans ancien-<date>/.")
        sys.exit(6)
    try:
        import moteur
        r = moteur.verifier(rapide=True)
    except SystemExit: raise
    except Exception as x: r = {'ok': False, 'manque': ['controle'], 'erreur': f'contrôle impossible : {x}'}
    if not r.get('ok'):
        print("Je ne fais pas la voix : le moteur vidéo n'est pas prêt sur cet ordinateur (" + ', '.join(r.get('manque') or []) + "). "
              "Rien n'a été dépensé ni envoyé nulle part. Lance « python3 outils/moteur.py --reparer » (gratuit), "
              "puis recommence.")
        if r.get('erreur'): print('Détail :', str(r['erreur'])[-600:])
        sys.exit(5)

def enregistrer(f, audio):
    """3.29 : le son payé s'écrit à côté puis prend sa place d'un seul geste : un fichier à moitié écrit (disque plein, antivirus)
    n'est jamais pris pour une voix déjà payée. S'il ne peut pas s'écrire dans le dossier, il est gardé ailleurs et dit."""
    f = pathlib.Path(f); tmp = f.with_name(f.stem + '.partiel' + f.suffix)
    try:
        tmp.write_bytes(audio); systeme.remplacer(tmp, f)
        # 3.33 : la vidéo a maintenant une voix payée : plus rien ne doit la faire prendre pour la voix gratuite d'avant
        (f.parent / 'voix_libre.json').unlink(missing_ok=True); shutil.rmtree(f.parent / 'prises', ignore_errors=True)
    except OSError as x:
        try: tmp.unlink(missing_ok=True)
        except OSError: pass
        garde = None
        try:
            import tempfile
            g = pathlib.Path(tempfile.gettempdir()) / f'clap-voix-payee-{f.parent.name}-{int(time.time())}{f.suffix}'
            g.write_bytes(audio); garde = g
        except OSError: pass
        print("La voix est payée, mais je n'ai pas pu l'enregistrer dans son dossier (" + str(x)[:160] + ")."
              + (f" Je l'ai gardée ici : {garde}. Elle se copie dans le dossier sous le nom {f.name}, au lieu de la repayer." if garde else '')
              + " Ne pas relancer tout seul : demander à l'utilisateur.")
        sys.exit(3)

def assembler(dossier, liste):
    """3.29 : les morceaux recollés à côté, puis mis en place d'un seul geste (un collage raté ne laisse jamais un voix.mp3
    incomplet, qui passait pour une voix déjà payée) ; les morceaux restent tant que la voix n'est pas en place"""
    tmp = dossier / 'voix.partiel.mp3'
    try:
        subprocess.run([systeme.ffmpeg(), '-v', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', str(liste), '-c', 'copy', str(tmp)], check=True)
        systeme.remplacer(tmp, dossier / 'voix.mp3')
    except BaseException:
        try: tmp.unlink(missing_ok=True)
        except OSError: pass
        raise

def noter(dossier, n, prix, quoi='voix'):
    """une dépense : d'un seul geste et sous verrou (trois voix en même temps ne s'effacent jamais l'une l'autre)"""
    dep = compte_de(dossier) / 'depenses.json'
    with systeme.verrou(dep):
        try: L = json.loads(systeme.lire_texte(dep)) if dep.exists() else []
        except Exception: L = []
        L.append({'video': pathlib.Path(dossier).name, 'quoi': quoi, 'caracteres': n, 'euros_estimes': round(prix, 2), 'date': time.strftime('%Y-%m-%d')})
        systeme.ecrire_json(dep, L, indent=1)

# ——— 3.01 : une voix ElevenLabs créée d'après la description du client (« Décris-la avec tes mots ») ———
# --dessiner : 3 voix à écouter (payant : la phrase d'essai se compte comme du texte lu, une seule fois pour les 3 ; jamais sans
# --oui, donné après le bouton « Créer 3 voix sur mesure · <prix> » du client). --garder : la voix qu'il garde entre dans sa
# bibliothèque ElevenLabs (gratuit, une place de voix).
DESSIN_MODELE = 'eleven_ttv_v3'  # le plus récent pour créer une voix (il n'existe pas de v4 pour la création)
def _opt(args, nom, defaut=None):
    return args[args.index(nom) + 1] if nom in args and args.index(nom) + 1 < len(args) else defaut
def demandes_liees(compte, demande):
    """la demande en cours et celles qu'elle reprend (« Reprendre » envoie la même demande avec `reprise_de`)"""
    if not demande: return []
    try: D = {x.get('id'): x for x in json.loads(systeme.lire_texte(pathlib.Path(compte) / 'etat.json')).get('demandes') or []}
    except Exception: D = {}
    L = [demande]
    while (D.get(L[-1]) or {}).get('reprise_de') and D[L[-1]]['reprise_de'] not in L and len(L) < 20: L.append(D[L[-1]]['reprise_de'])
    return L
def journal_dessins(compte, demande=None, valeur=None):
    """ce que chaque demande de voix sur mesure a déjà fait (voix-sur-mesure.json du compte) : `appel` (ElevenLabs appelé, réponse
    pas encore rangée) puis `faite` (avec son lot). Sans demande : le lit. Avec : écrit sa ligne (None la retire)."""
    f = pathlib.Path(compte) / 'voix-sur-mesure.json'
    with systeme.verrou(f):
        try: j = json.loads(systeme.lire_texte(f)) if f.exists() else {}
        except Exception: j = {}
        if not isinstance(j, dict): j = {}
        if demande:
            if valeur is None: j.pop(demande, None)
            else: j[demande] = valeur
            systeme.ecrire_json(f, j, indent=1)
    return j
def lot_deja_paye(compte, demandes):
    """les voix sur mesure déjà payées pour l'une de ces demandes : leur liste (comme dessiner la rend), ou None"""
    if not demandes: return None
    compte = pathlib.Path(compte); L = []
    for d in sorted((compte / 'voix').glob('d-*-*')):
        try: x = json.loads(systeme.lire_texte(d / 'dessin.json'))
        except Exception: continue
        if x.get('demande') in demandes and (d / 'extrait.mp3').exists():
            L.append({'id': d.name, 'nom': x.get('nom') or f"Voix sur mesure {d.name.rsplit('-', 1)[-1]}", 'description': str(x.get('description') or '')[:200],
                      'extrait': (d / 'extrait.mp3').relative_to(compte).as_posix()})
    if L: return L
    # payées, puis rangées ailleurs depuis (le client en a gardé une : les trois dossiers sont partis) : toujours pas repayées
    j = journal_dessins(compte)
    return [] if any((j.get(x) or {}).get('etat') == 'faite' for x in demandes) else None
def dessiner(args):
    import base64
    compte = RACINE / 'donnees' / 'comptes' / (args[1] if len(args) > 1 else '')
    if len(args) < 2 or not compte.is_dir(): print('Compte inconnu.'); sys.exit(1)
    desc = (_opt(args, '--description') or '').strip(); texte = (_opt(args, '--texte') or '').strip()
    if not 20 <= len(desc) <= 1000: print('La description fait 20 à 1000 caractères.'); sys.exit(1)
    if not 100 <= len(texte) <= 300: print("La phrase d'essai fait 100 à 300 caractères (ElevenLabs en demande au moins 100)."); sys.exit(1)
    r = reglages(); tarif = r.get('prix_pour_1000_caracteres', 0.30); prix = len(texte) / 1000 * tarif
    print(f"Phrase d'essai : {len(texte)} caractères. Prix estimé : environ {prix:.2f} € pour les 3 voix.", file=sys.stderr)
    accorde = _opt(args, '--prix')
    if '--oui' not in args: print("Rien n'a été dépensé. Relancer avec --oui après l'accord écrit de l'utilisateur.", file=sys.stderr); return
    if accorde is not None and prix > float(accorde) + 0.01:
        print(f"Le prix ({prix:.2f} €) dépasse celui accordé ({float(accorde):.2f} €) : rien n'est dépensé. Raccourcis la phrase d'essai.", file=sys.stderr); sys.exit(4)
    # 3.29 : la même demande relancée (travail repris après une coupure, une limite, une mise à jour) retrouve les voix déjà
    # payées et les rend sans rien appeler ; et si un premier appel est resté sans réponse, elle ne paie pas une deuxième fois
    demande = os.environ.get('CLAP_DEMANDE', ''); demandes = demandes_liees(compte, demande)
    deja = lot_deja_paye(compte, demandes)
    if deja == []:
        print("Les voix sur mesure de cette demande ont déjà été créées et payées, puis rangées (le client en a gardé une) : rien à refaire. Rien n'a été dépensé.")
        sys.exit(6)
    if deja is not None:
        print("Ces voix sur mesure sont déjà créées et payées pour cette demande : je ne les repaie pas. Rien n'a été dépensé.", file=sys.stderr)
        print(json.dumps(deja, ensure_ascii=False, indent=1)); return
    with paiement(compte):
        j = journal_dessins(compte)
        if any((j.get(x) or {}).get('etat') == 'appel' for x in demandes):
            print("Un premier essai de création de ces voix est resté sans réponse : ElevenLabs l'a peut-être déjà compté. Je ne paie pas "
                  "une deuxième fois. Rien de plus n'a été dépensé : demander à l'utilisateur (le bouton « Créer 3 voix sur mesure » vaut un nouvel accord).")
            sys.exit(3)
        if demande: journal_dessins(compte, demande, {'etat': 'appel', 'le': time.strftime('%Y-%m-%dT%H:%M:%S')})
        try: rep = json.loads(appel('/text-to-voice/design', {'voice_description': desc, 'text': texte, 'model_id': DESSIN_MODELE}))
        except SystemExit:
            if REFUS_NET and demande: journal_dessins(compte, demande, None)   # refusé par ElevenLabs : rien n'a été compté
            raise
        noter(compte / 'voix' / 'sur-mesure', len(texte), prix, 'voix sur mesure')
        lot = time.strftime('%Y%m%d%H%M%S'); L = []
        for i, p in enumerate(rep.get('previews') or [], 1):
            d = compte / 'voix' / f'd-{lot}-{i}'; d.mkdir(parents=True, exist_ok=True)
            (d / 'extrait.mp3').write_bytes(base64.b64decode(p['audio_base_64']))
            systeme.ecrire_json(d / 'dessin.json', {'generated_voice_id': p['generated_voice_id'], 'description': desc, 'texte': texte, 'lot': lot,
                                                    'demande': demande, 'nom': f'Voix sur mesure {i}'})
            L.append({'id': d.name, 'nom': f'Voix sur mesure {i}', 'description': desc[:200], 'extrait': (d / 'extrait.mp3').relative_to(compte).as_posix()})
        if demande: journal_dessins(compte, demande, {'etat': 'faite', 'lot': lot, 'voix': L, 'le': time.strftime('%Y-%m-%dT%H:%M:%S')})
    print(json.dumps(L, ensure_ascii=False, indent=1))
def garder(args):
    compte = RACINE / 'donnees' / 'comptes' / (args[1] if len(args) > 1 else '')
    i = _opt(args, '--id') or ''
    import re
    if len(args) < 2 or not compte.is_dir() or not re.fullmatch(r'd-\d{14}-\d', i): print('Voix inconnue.'); sys.exit(1)
    d = compte / 'voix' / i; f = d / 'dessin.json'
    if not f.exists(): print('Cette voix sur mesure n’existe plus.'); sys.exit(1)
    x = json.loads(systeme.lire_texte(f)); nom = (_opt(args, '--nom') or 'Ma voix sur mesure').strip()[:60]
    v = json.loads(appel('/text-to-voice', {'voice_name': nom, 'voice_description': x['description'][:1000], 'generated_voice_id': x['generated_voice_id']}))
    vid = v.get('voice_id')
    if not vid: print("ElevenLabs n'a pas gardé la voix."); sys.exit(3)
    n = compte / 'voix' / vid; n.mkdir(parents=True, exist_ok=True)
    shutil.copyfile(d / 'extrait.mp3', n / 'extrait.mp3')
    for s in (compte / 'voix').glob(f"d-{x['lot']}-*"): shutil.rmtree(s, ignore_errors=True)   # les deux autres ne servent plus
    print(json.dumps({'id': vid, 'nom': nom, 'description': x['description'][:200], 'extrait': (n / 'extrait.mp3').relative_to(compte).as_posix(), 'sur_mesure': True}, ensure_ascii=False))

MORCEAU_MAXI = 2500   # 2.97 : un texte de 4 ou 5 minutes (jusqu'à 5400 caractères) part en plusieurs morceaux, coupés entre deux phrases

def decouper(texte, maxi=MORCEAU_MAXI):
    """le texte en morceaux d'au plus `maxi` caractères, coupés entre deux paragraphes, sinon entre deux phrases (jamais au milieu
    d'une phrase, sauf une phrase plus longue que `maxi` à elle seule). Recollés dans l'ordre, ils redonnent tout le texte."""
    import re
    if len(texte) <= maxi: return [texte]
    unites = []
    for par in re.split(r'(?<=\n)(?=\s*\S)', texte):           # les paragraphes (chacun garde son retour à la ligne)
        if len(par) <= maxi: unites.append(par); continue
        unites += [x for x in re.split(r'(?<=[.!?…])(?=\s)', par) if x]   # puis les phrases
    L, cour = [], ''
    for u in unites:
        while len(u) > maxi:
            if cour: L.append(cour); cour = ''
            L.append(u[:maxi]); u = u[maxi:]
        if cour and len(cour) + len(u) > maxi: L.append(cour); cour = ''
        cour += u
    if cour.strip(): L.append(cour)
    return L

def gratuite(dossier, voix):
    """la voix de cette vidéo est-elle une voix gratuite (Qwen, fabriquée sur l'ordinateur) ? Pour un sketch : toutes ses voix."""
    import voix_libre
    compte = compte_de(dossier).name
    d = pathlib.Path(dossier) / 'dialogue.json'
    if d.exists():
        V = {x.get('voix') for x in json.loads(d.read_text(encoding='utf-8'))}
        g = [voix_libre.est_gratuite(compte, v, catalogue_aussi=True) for v in V]
        if any(g) and not all(g):
            print("Ce sketch mélange des voix gratuites et des voix ElevenLabs : prends des voix d'une seule sorte pour toutes les répliques."); sys.exit(1)
        return bool(g) and all(g)
    return voix_libre.est_gratuite(compte, voix, catalogue_aussi=True)

def voix_gratuite(dossier, voix, args):
    """la voix gratuite : rien à payer, fabriquée sur cet ordinateur (outils/voix_libre.py). Mêmes garde-fous que la voix payée."""
    import voix_libre
    d = pathlib.Path(dossier) / 'dialogue.json'
    n = sum(len(x['texte']) for x in json.loads(d.read_text(encoding='utf-8'))) if d.exists() else len((pathlib.Path(dossier) / 'texte_joue.txt').read_text(encoding='utf-8'))
    print(f"Texte : {n} caractères. Voix gratuite ({voix}), fabriquée sur cet ordinateur. Prix : 0,00 €.")
    if '--oui' not in args: print("Rien à payer. Relancer avec --oui pour la fabriquer."); return
    if voix_libre.langue_de(dossier) in voix_libre.SECOURS: pass   # la voix de secours : voix_libre.fabriquer vérifie qu'elle est installée
    elif not voix_libre.prete():
        print("La voix gratuite n'est pas installée sur cet ordinateur : Coulisses › Tes vidéos › La voix › « Installer la voix gratuite ». "
              "Rien n'a été fabriqué."); sys.exit(7)
    relire = [n for n in ' '.join(args[args.index('--phrases') + 1:][:1]).replace(',', ' ').split() if n.isdigit()] if '--phrases' in args else []   # 3.33 : ces phrases-là seulement
    garde_fous(dossier, gratuite=True)
    voix_libre.fabriquer(dossier, voix) if not relire else voix_libre.fabriquer(dossier, voix, relire)

# ——— 3.21 : les voix de la bibliothèque publique d'ElevenLabs, à écouter et à choisir pour une vidéo (« je veux les voix
# elevenlabs à écouter et choisir par le client s'il veut passer par elevenlabs », 12 décembre 2026). Lire la liste et écouter
# les extraits est gratuit ; prendre une voix l'ajoute à sa bibliothèque (gratuit) ; seule la lecture d'une vidéo se paie ———
BIBLIO = RACINE / 'donnees' / 'elevenlabs-bibliotheque.json'
BIBLIO_PAGES, BIBLIO_DUREE = 3, 24 * 3600
USAGES = {'narrative_story': ('conteur', 'Conteur'), 'conversational': ('discussion', 'Comme une discussion'),
          'informative_educational': ('explication', 'Pour expliquer'), 'social_media': ('reseaux', 'Pour les réseaux'),
          'advertisement': ('publicite', 'Publicité'), 'entertainment_tv': ('animateur', 'Animateur'),
          'characters_animation': ('personnage', 'Personnage')}
TRAITS = {'professional': 'professionnelle', 'calm': 'calme', 'deep': 'grave', 'warm': 'chaleureuse', 'confident': 'assurée',
          'casual': 'décontractée', 'energetic': 'énergique', 'soft': 'douce', 'pleasant': 'agréable', 'crisp': 'nette',
          'smooth': 'veloutée', 'mature': 'posée', 'upbeat': 'enjouée', 'serious': 'sérieuse', 'intense': 'intense',
          'gentle': 'douce', 'excited': 'enthousiaste', 'expressive': 'expressive', 'husky': 'voilée', 'whispery': 'chuchotée',
          'relaxed': 'détendue', 'modulated': 'bien posée', 'wise': 'sage', 'meditative': 'apaisante', 'chill': 'tranquille', 'formal': 'soignée', 'friendly': 'amicale', 'cheerful': 'joyeuse', 'dramatic': 'dramatique'}
ACCENTS = {'parisian': 'accent parisien', 'standard': 'accent standard', 'french': 'accent standard', 'quebec': 'accent québécois',
           'canadian': 'accent québécois', 'belgian': 'accent belge', 'swiss': 'accent suisse', 'african': 'accent africain',
           'southern': 'accent du Sud', 'marseille': 'accent du Sud'}

def nom_court(n):
    """« Nicolas - Narrator » -> « Nicolas » : le prénom que la voix porte, sans les mots anglais qui la décrivent"""
    import re
    n = re.split(r'\s+[-–—|:]\s+|\s*[(\[]', str(n or '').strip())[0].strip()
    return (n or 'Voix')[:40]

def fiche_bibliotheque(v):
    """une voix de la bibliothèque publique, dite en français : genre, âge, usage, traits et accent"""
    genre = 'femme' if v.get('gender') == 'female' else 'homme'
    usage = USAGES.get(v.get('use_case') or '', ('autre', ''))
    mots = [('Femme' if genre == 'femme' else 'Homme') + (' jeune' if v.get('age') == 'young' else '')]
    if usage[1]: mots.append(usage[1].lower())
    t = TRAITS.get(str(v.get('descriptive') or '').lower())
    if t: mots.append('voix ' + t)
    a = ACCENTS.get(str(v.get('accent') or '').lower())
    if a: mots.append(a)
    return {'id': v['voice_id'], 'proprietaire': v.get('public_owner_id') or '', 'nom': nom_court(v.get('name')), 'genre': genre,
            'usage': usage[0], 'description': ' · '.join(mots), 'extrait': v.get('preview_url') or None,
            'utilisee': int(v.get('usage_character_count_1y') or 0)}

def tri_bibliotheque(brutes, compte_gratuit=False):
    """ce que le client peut prendre : pas de voix âgée (règle du propriétaire), pas de voix au prix majoré ni payée à son
    auteur (le client paierait plus que le prix affiché), avec un extrait ; sur un compte ElevenLabs gratuit, seulement les
    voix permises aux comptes gratuits ; les plus utilisées d'abord, sans doublon"""
    L, vu = [], set()
    for v in brutes:
        if not v.get('voice_id') or v['voice_id'] in vu or not v.get('preview_url'): continue
        if v.get('age') not in ('young', 'middle_aged'): continue
        if v.get('fiat_rate') is not None or float(v.get('rate') or 1) != 1: continue
        if compte_gratuit and v.get('free_users_allowed') is False: continue
        vu.add(v['voice_id']); L.append(fiche_bibliotheque(v))
    return sorted(L, key=lambda x: -x['utilisee'])

def lire_bibliotheque(langue='fr'):
    """la liste (gardée 24 h) : quelques pages de la bibliothèque publique et le type d'abonnement du client, lus gratuitement"""
    import re
    langue = langue if re.fullmatch(r'[a-z]{2}', langue or '') else 'fr'
    try:
        c = json.loads(systeme.lire_texte(BIBLIO))
        if c.get('langue') == langue and time.time() - c.get('date', 0) < BIBLIO_DUREE: return c
    except Exception: pass
    brutes = []
    for page in range(BIBLIO_PAGES):
        d = json.loads(appel(f'/shared-voices?page_size=100&page={page}&language={langue}&sort=usage_character_count_1y'))
        brutes += d.get('voices') or []
        if not d.get('has_more'): break
    try: niveau = json.loads(appel('/user/subscription')).get('tier') or ''
    except SystemExit: niveau = ''
    c = {'date': time.time(), 'langue': langue, 'abonnement': niveau, 'voix': tri_bibliotheque(brutes, niveau == 'free')}
    BIBLIO.parent.mkdir(parents=True, exist_ok=True); BIBLIO.write_text(json.dumps(c, ensure_ascii=False), encoding='utf-8')
    return c

def bibliotheque(args):
    c = lire_bibliotheque(_opt(args, '--langue') or 'fr')
    g, u = _opt(args, '--genre'), _opt(args, '--usage')
    L = [x for x in c['voix'] if (g not in ('femme', 'homme') or x['genre'] == g) and (not u or x['usage'] == u)]
    n = int(_opt(args, '--depuis') or 0)
    print(json.dumps({'voix': L[n:n + 24], 'total': len(L), 'abonnement': c.get('abonnement') or ''}, ensure_ascii=False))

def ajouter_bibliotheque(args):
    import re
    compte = RACINE / 'donnees' / 'comptes' / (args[1] if len(args) > 1 else '')
    i = _opt(args, '--voix') or ''
    if len(args) < 2 or not re.fullmatch(r'[a-z0-9_-]{1,80}', args[1]) or not compte.is_dir() or not re.fullmatch(r'[A-Za-z0-9]{8,40}', i):
        print('Voix inconnue.'); sys.exit(1)
    try: x = next(y for y in json.loads(systeme.lire_texte(BIBLIO)).get('voix', []) if y['id'] == i)
    except Exception: print('Cette voix n’est plus dans la liste : rouvre la liste des voix ElevenLabs, puis reprends-la.'); sys.exit(1)
    nom = (_opt(args, '--nom') or x['nom']).strip()[:60] or x['nom']
    deja = next((v for v in json.loads(appel('/voices')).get('voices', []) if v.get('voice_id') == i
                 or (v.get('sharing') or {}).get('original_voice_id') == i), None)
    vid = deja.get('voice_id') if deja else json.loads(appel(f"/voices/add/{x['proprietaire']}/{i}", {'new_name': nom})).get('voice_id')
    if not vid: print("ElevenLabs n'a pas ajouté la voix."); sys.exit(3)
    f, rel = compte / 'voix' / vid / 'extrait.mp3', None
    try:
        if x.get('extrait') and (not f.exists() or f.stat().st_size < 1000): telecharger(x['extrait'], f)
        rel = f.relative_to(compte).as_posix() if f.exists() else None
    except Exception as e: print('Extrait gratuit introuvable :', e, file=sys.stderr)
    print(json.dumps({'id': vid, 'nom': nom, 'description': x['description'], 'extrait': rel, 'bibliotheque': True}, ensure_ascii=False))

def main():
    args = sys.argv[1:]
    if not args: print(__doc__); sys.exit(1)
    r = reglages()
    if args[0] == '--credits':
        s = json.loads(appel('/user/subscription'))
        info = {'utilises': s.get('character_count'), 'limite': s.get('character_limit'), 'renouvellement': s.get('next_character_count_reset_unix')}
        (RACINE / 'donnees' / 'credits.json').write_text(json.dumps(info), encoding='utf-8')
        print(f"Crédits : {info['utilises']} caractères utilisés sur {info['limite']}."); return
    if args[0] == '--voix-du-compte':
        L = [fiche(v) for v in json.loads(appel('/voices')).get('voices', [])]
        if '--json' in args: print(json.dumps(L, ensure_ascii=False, indent=1)); return
        for v in L:
            print(f"{v['id']}  {v['nom']}  [{v['langue'] or '?'}]  {'extrait gratuit' if v['preview_url'] else 'pas d’extrait gratuit'}  — {v['description'][:90]}")
        return
    # 3.06 : « Ta bibliothèque ElevenLabs est pleine » (une cliente, 8 décembre 2026) : Clap montre ses voix personnelles (celles
    # qui prennent une place : toutes sauf les voix d'ElevenLabs) et en retire une, à sa demande, pour garder la nouvelle
    if args[0] == '--mes-voix':
        L = [{'id': f['id'], 'nom': f['nom'], 'categorie': f['categorie'], 'description': f['description'][:160]}
             for f in (fiche(v) for v in json.loads(appel('/voices')).get('voices', [])) if f['categorie'] != 'premade']
        print(json.dumps(L, ensure_ascii=False)); return
    if args[0] == '--retirer':
        import re
        i = args[1] if len(args) > 1 else ''
        if not re.fullmatch(r'[A-Za-z0-9]{8,40}', i): print('Voix inconnue.'); sys.exit(1)
        if not any(v.get('voice_id') == i and v.get('category') != 'premade' for v in json.loads(appel('/voices')).get('voices', [])):
            print("Cette voix n'est pas une voix personnelle de ta bibliothèque ElevenLabs."); sys.exit(1)
        req = urllib.request.Request(API + '/voices/' + i, method='DELETE', headers={'xi-api-key': cle()})
        try: urllib.request.urlopen(req, timeout=60).read()
        except urllib.error.HTTPError as e: print('ElevenLabs a refusé de retirer cette voix :', e.code, e.read()[:200].decode(errors='ignore')); sys.exit(3)
        except (urllib.error.URLError, OSError) as e: print("ElevenLabs n'a pas répondu :", str(e)[:200]); sys.exit(3)
        print(json.dumps({'retiree': i})); return
    if args[0] == '--extraits':
        compte = RACINE / 'donnees' / 'comptes' / args[1]
        if not compte.is_dir(): print('Compte inconnu :', args[1]); sys.exit(1)
        ids = [x for x in (args[args.index('--ids') + 1] if '--ids' in args else '').split(',') if x]
        tout = {v['voice_id']: fiche(v) for v in json.loads(appel('/voices')).get('voices', [])}
        L = []
        for i in ids:
            v = tout.get(i)
            if not v: L.append({'id': i, 'absente': True, 'message': "Cette voix n'est pas dans sa bibliothèque ElevenLabs."}); continue
            rel, payant = None, True
            if v['preview_url']:
                f = compte / 'voix' / i / 'extrait.mp3'
                try:
                    if not f.exists() or f.stat().st_size < 1000: telecharger(v['preview_url'], f)
                    rel, payant = f.relative_to(compte).as_posix(), False
                except Exception as x: print('Extrait gratuit introuvable pour', v['nom'], ':', x, file=sys.stderr)
            L.append({'id': i, 'nom': v['nom'], 'description': v['description'], 'langue': v['langue'], 'extrait': rel, 'extrait_payant': payant})
        print(json.dumps(L, ensure_ascii=False, indent=1)); return
    if args[0] == '--dessiner':
        dessiner(args); return
    if args[0] == '--garder':
        garder(args); return
    if args[0] == '--bibliotheque':
        bibliotheque(args); return
    if args[0] == '--ajouter-bibliotheque':
        ajouter_bibliotheque(args); return
    dossier = pathlib.Path(args[0]); r = reglages(dossier)
    voix = args[args.index('--voix') + 1] if '--voix' in args else r.get('voix', {}).get('id', 'MBIQRZjHPU6xEjGuB3b8')
    modele = args[args.index('--modele') + 1] if '--modele' in args else r.get('voix', {}).get('modele', 'eleven_v4')
    tarif = r.get('prix_pour_1000_caracteres', 0.30)
    dialogue = dossier / 'dialogue.json'
    if gratuite(dossier, voix):
        voix_gratuite(dossier, voix, args); return
    if '--phrases' in args: print("Relire quelques phrases seulement ne marche qu'avec une voix gratuite. Rien n'a été dépensé."); sys.exit(1)
    if dialogue.exists():
        L = json.loads(dialogue.read_text(encoding='utf-8')); n = sum(len(x['texte']) for x in L); prix = n / 1000 * tarif
        print(f"Dialogue : {len(L)} répliques, {n} caractères, en {(len(L) + 6) // 7} morceaux. Prix estimé : environ {prix:.2f} €.")
        if '--oui' not in args: print("Rien n'a été dépensé. Relancer avec --oui après l'accord écrit de l'utilisateur."); return
        garde_fous(dossier)
        # 2.94 : un morceau déjà reçu (et payé) lors d'un essai coupé n'est jamais repayé ; chaque morceau est noté dès qu'il arrive.
        # Son nom porte l'empreinte de ce qui est demandé (répliques, voix, modèle) : un texte corrigé fait toujours un morceau neuf
        import hashlib
        morceaux = []; A = []   # A : (k, fichier, corps, caractères) de chaque morceau, dans l'ordre
        for k in range(0, len(L), 7):
            corps = {'inputs': [{'text': x['texte'], 'voice_id': x['voix']} for x in L[k:k + 7]], 'model_id': modele,
                     'language_code': r.get('langue', 'fr'), 'settings': {'stability': 0.0}}
            h = hashlib.sha256(json.dumps(corps, sort_keys=True, ensure_ascii=False).encode('utf-8')).hexdigest()[:10]
            f = dossier / f'morceau_{k // 7}_{h}.mp3'; morceaux.append(f)
            A.append((k, f, corps, sum(len(x['texte']) for x in L[k:k + 7])))
        # 3.29 : le plafond du pilote ne compte que ce qui reste à payer (les morceaux déjà reçus sont déjà dans les dépenses)
        reste = reste_a_payer(dossier, [(f, nk) for _, f, _, nk in A], tarif)
        if '--pilote' in args and reste > 0: plafond(dossier, reste)
        for k, f, corps, nk in A:
            if f.exists() and f.stat().st_size > 1000: print('Morceau', k // 7, 'déjà reçu'); continue
            with paiement(compte_de(dossier)):
                audio = appel_paye(dossier, '/text-to-dialogue', corps, f)
                try: enregistrer(f, audio)
                finally: noter(dossier, nk, nk / 1000 * tarif, 'dialogue')   # 3.29 : payé, donc noté, même si l'écriture échoue
                fin_paiement(dossier)
            print('Morceau', k // 7, 'reçu')
        liste = dossier / 'morceaux.txt'; liste.write_text(''.join(f"file '{m.name}'\n" for m in morceaux), encoding='utf-8')
        assembler(dossier, liste)
        for m in [*morceaux, liste]: m.unlink(missing_ok=True)   # la voix est assemblée : les morceaux ne servent plus
        print('Voix enregistrée :', dossier / 'voix.mp3'); return
    texte = (dossier / 'texte_joue.txt').read_text(encoding='utf-8'); n = len(texte); prix = n / 1000 * tarif
    print(f"Texte : {n} caractères. Prix estimé : environ {prix:.2f} €. Voix {voix}, modèle {modele}.")
    if '--oui' not in args: print("Rien n'a été dépensé. Relancer avec --oui après l'accord écrit de l'utilisateur."); return
    garde_fous(dossier)
    M = decouper(texte)
    if len(M) == 1:
        if '--pilote' in args: plafond(dossier, prix)
        with paiement(compte_de(dossier)):
            audio = appel_paye(dossier, f'/text-to-speech/{voix}', {'text': texte, 'model_id': modele, 'language_code': r.get('langue', 'fr'),
                                                        'voice_settings': {'stability': 0.0, 'similarity_boost': 0.8}}, dossier / 'voix.mp3')
            try: enregistrer(dossier / 'voix.mp3', audio)
            finally: noter(dossier, n, prix)   # 3.29 : payé, donc noté, même si l'écriture échoue
            fin_paiement(dossier)
        print('Voix enregistrée :', dossier / 'voix.mp3'); return
    # 2.97 : un long texte (4 ou 5 minutes) part en morceaux ; comme pour les dialogues, un morceau déjà reçu (et payé) n'est jamais
    # repayé, et son nom porte l'empreinte de ce qui est demandé
    import hashlib
    A = []   # (fichier, corps, texte) de chaque morceau, dans l'ordre
    for k, m in enumerate(M):
        corps = {'text': m, 'model_id': modele, 'language_code': r.get('langue', 'fr'),
                 'voice_settings': {'stability': 0.0, 'similarity_boost': 0.8}}
        h = hashlib.sha256(json.dumps([voix, corps], sort_keys=True, ensure_ascii=False).encode('utf-8')).hexdigest()[:10]
        A.append((dossier / f'morceau_{k}_{h}.mp3', corps, m))
    # 3.29 : à la reprise d'une longue voix coupée en route, le plafond du pilote ne compte que les morceaux qui restent à payer
    # (ceux déjà reçus sont déjà dans les dépenses du mois : les recompter refusait à tort une reprise près du plafond)
    reste = reste_a_payer(dossier, [(f, len(m)) for f, _, m in A], tarif)
    if '--pilote' in args and reste > 0: plafond(dossier, reste)
    morceaux = []
    for k, (f, corps, m) in enumerate(A):
        morceaux.append(f)
        if f.exists() and f.stat().st_size > 1000: print('Morceau', k + 1, 'sur', len(M), 'déjà reçu'); continue
        with paiement(compte_de(dossier)):
            audio = appel_paye(dossier, f'/text-to-speech/{voix}', corps, f)
            try: enregistrer(f, audio)
            finally: noter(dossier, len(m), len(m) / 1000 * tarif)
            fin_paiement(dossier)
        print('Morceau', k + 1, 'sur', len(M), 'reçu')
    liste = dossier / 'morceaux.txt'; liste.write_text(''.join(f"file '{m.name}'\n" for m in morceaux), encoding='utf-8')
    assembler(dossier, liste)
    for m in [*morceaux, liste]: m.unlink(missing_ok=True)
    print('Voix enregistrée :', dossier / 'voix.mp3')

if __name__ == '__main__':
    import temps   # 3.21 : le temps de cette étape est noté (outils/temps.py)
    temps.mesurer(lambda a: 'voix' if len(a) > 1 and not a[1].startswith('-') and '--oui' in a else None, main)
