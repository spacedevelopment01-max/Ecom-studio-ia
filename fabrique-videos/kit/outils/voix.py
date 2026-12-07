#!/usr/bin/env python3
"""Fabrique la voix d'une vidéo chez ElevenLabs, ou avec la voix gratuite (outils/voix_libre.py) quand la voix de la chaîne
en est une (son dossier voix/<id>/voix.json dit « qwen ») : même commande, prix 0, rien n'est envoyé à ElevenLabs.

  python3 outils/voix.py donnees/comptes/<compte>/videos/<id>  -> affiche seulement le prix estimé, ne dépense rien
  python3 outils/voix.py donnees/comptes/<compte>/videos/<id> --oui -> fabrique la voix (payant)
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
import json, os, sys, time, urllib.request, urllib.error, pathlib, subprocess, shutil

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
    if not c: print("Clé ElevenLabs absente : l'utilisateur la colle dans la page (Mise en route, ou Aide › Ma clé ElevenLabs)."); sys.exit(2)
    return c
def appel(chemin, corps=None):
    req = urllib.request.Request(API + chemin, data=json.dumps(corps).encode() if corps is not None else None,
                                 method='POST' if corps is not None else 'GET', headers={'xi-api-key': cle(), 'Content-Type': 'application/json'})
    try: return urllib.request.urlopen(req, timeout=300).read()
    except urllib.error.HTTPError as e:
        msg = e.read()[:400].decode(errors='ignore')
        if e.code == 404 or 'voice_not_found' in msg:
            print("Cette voix n'est pas sur le compte de l'utilisateur. Liste ses voix : python3 outils/voix.py --voix-du-compte, "
                  "ou ajoute-la depuis la bibliothèque d'ElevenLabs (site ElevenLabs › Voices › Library).")
        elif e.code == 401: print("Clé ElevenLabs refusée : vérifier ELEVENLABS_API_KEY.")
        elif e.code == 402 or 'quota' in msg: print("Crédits ElevenLabs épuisés : l'utilisateur doit recharger son compte.")
        else: print('ElevenLabs a refusé :', e.code, msg)
        print("Ne pas relancer tout seul : demander à l'utilisateur."); sys.exit(3)
    except (urllib.error.URLError, OSError) as e:
        # 2.94 : connexion coupée ou réponse trop lente. Pour un appel payant, ElevenLabs a peut-être déjà compté la voix
        print("ElevenLabs n'a pas répondu (connexion coupée ou trop lente)"
              + (" : la voix a peut-être déjà été comptée sur ton compte ElevenLabs." if corps is not None else '.'), str(e)[:200])
        print("Ne pas relancer tout seul : demander à l'utilisateur."); sys.exit(3)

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

def garde_fous(dossier):
    """Avant de payer : rien n'est appelé si la vidéo ne pourra pas être montée, ou si sa voix est déjà payée."""
    dossier = pathlib.Path(dossier).resolve()
    if dossier.parent.name == 'voix': return   # un extrait de voix de la mise en route : pas de montage derrière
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
        print("Je ne paie pas la voix : le moteur vidéo n'est pas prêt sur cet ordinateur (" + ', '.join(r.get('manque') or []) + "). "
              "Rien n'a été dépensé, rien n'a été envoyé à ElevenLabs. Lance « python3 outils/moteur.py --reparer » (gratuit), "
              "puis recommence.")
        if r.get('erreur'): print('Détail :', str(r['erreur'])[-600:])
        sys.exit(5)

def noter(dossier, n, prix, quoi='voix'):
    """une dépense : d'un seul geste et sous verrou (trois voix en même temps ne s'effacent jamais l'une l'autre)"""
    dep = compte_de(dossier) / 'depenses.json'
    with systeme.verrou(dep):
        try: L = json.loads(systeme.lire_texte(dep)) if dep.exists() else []
        except Exception: L = []
        L.append({'video': pathlib.Path(dossier).name, 'quoi': quoi, 'caracteres': n, 'euros_estimes': round(prix, 2), 'date': time.strftime('%Y-%m-%d')})
        systeme.ecrire_json(dep, L, indent=1)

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
        print("La voix gratuite n'est pas installée sur cet ordinateur : Coulisses › La voix › « Installer la voix gratuite ». "
              "Rien n'a été fabriqué."); sys.exit(7)
    garde_fous(dossier)
    voix_libre.fabriquer(dossier, voix)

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
    dossier = pathlib.Path(args[0]); r = reglages(dossier)
    voix = args[args.index('--voix') + 1] if '--voix' in args else r.get('voix', {}).get('id', 'MBIQRZjHPU6xEjGuB3b8')
    modele = args[args.index('--modele') + 1] if '--modele' in args else r.get('voix', {}).get('modele', 'eleven_v4')
    tarif = r.get('prix_pour_1000_caracteres', 0.30)
    dialogue = dossier / 'dialogue.json'
    if gratuite(dossier, voix):
        voix_gratuite(dossier, voix, args); return
    if dialogue.exists():
        L = json.loads(dialogue.read_text(encoding='utf-8')); n = sum(len(x['texte']) for x in L); prix = n / 1000 * tarif
        print(f"Dialogue : {len(L)} répliques, {n} caractères, en {(len(L) + 6) // 7} morceaux. Prix estimé : environ {prix:.2f} €.")
        if '--oui' not in args: print("Rien n'a été dépensé. Relancer avec --oui après l'accord écrit de l'utilisateur."); return
        garde_fous(dossier)
        if '--pilote' in args: plafond(dossier, prix)
        morceaux = []
        for k in range(0, len(L), 7):
            corps = {'inputs': [{'text': x['texte'], 'voice_id': x['voix']} for x in L[k:k + 7]], 'model_id': modele,
                     'language_code': r.get('langue', 'fr'), 'settings': {'stability': 0.0}}
            # 2.94 : un morceau déjà reçu (et payé) lors d'un essai coupé n'est jamais repayé ; chaque morceau est noté dès qu'il arrive.
            # Son nom porte l'empreinte de ce qui est demandé (répliques, voix, modèle) : un texte corrigé fait toujours un morceau neuf
            import hashlib
            h = hashlib.sha256(json.dumps(corps, sort_keys=True, ensure_ascii=False).encode('utf-8')).hexdigest()[:10]
            f = dossier / f'morceau_{k // 7}_{h}.mp3'; morceaux.append(f)
            if f.exists() and f.stat().st_size > 1000: print('Morceau', k // 7, 'déjà reçu'); continue
            nk = sum(len(x['texte']) for x in L[k:k + 7])
            f.write_bytes(appel('/text-to-dialogue', corps)); noter(dossier, nk, nk / 1000 * tarif, 'dialogue')
            print('Morceau', k // 7, 'reçu')
        liste = dossier / 'morceaux.txt'; liste.write_text(''.join(f"file '{m.name}'\n" for m in morceaux), encoding='utf-8')
        subprocess.run([systeme.ffmpeg(), '-v', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', str(liste), '-c', 'copy', str(dossier / 'voix.mp3')], check=True)
        for m in [*morceaux, liste]: m.unlink(missing_ok=True)   # la voix est assemblée : les morceaux ne servent plus
        print('Voix enregistrée :', dossier / 'voix.mp3'); return
    texte = (dossier / 'texte_joue.txt').read_text(encoding='utf-8'); n = len(texte); prix = n / 1000 * tarif
    print(f"Texte : {n} caractères. Prix estimé : environ {prix:.2f} €. Voix {voix}, modèle {modele}.")
    if '--oui' not in args: print("Rien n'a été dépensé. Relancer avec --oui après l'accord écrit de l'utilisateur."); return
    garde_fous(dossier)
    if '--pilote' in args: plafond(dossier, prix)
    M = decouper(texte)
    if len(M) == 1:
        audio = appel(f'/text-to-speech/{voix}', {'text': texte, 'model_id': modele, 'language_code': r.get('langue', 'fr'),
                                                    'voice_settings': {'stability': 0.0, 'similarity_boost': 0.8}})
        (dossier / 'voix.mp3').write_bytes(audio); noter(dossier, n, prix)
        print('Voix enregistrée :', dossier / 'voix.mp3'); return
    # 2.97 : un long texte (4 ou 5 minutes) part en morceaux ; comme pour les dialogues, un morceau déjà reçu (et payé) n'est jamais
    # repayé, et son nom porte l'empreinte de ce qui est demandé
    import hashlib
    morceaux = []
    for k, m in enumerate(M):
        corps = {'text': m, 'model_id': modele, 'language_code': r.get('langue', 'fr'),
                 'voice_settings': {'stability': 0.0, 'similarity_boost': 0.8}}
        h = hashlib.sha256(json.dumps([voix, corps], sort_keys=True, ensure_ascii=False).encode('utf-8')).hexdigest()[:10]
        f = dossier / f'morceau_{k}_{h}.mp3'; morceaux.append(f)
        if f.exists() and f.stat().st_size > 1000: print('Morceau', k + 1, 'sur', len(M), 'déjà reçu'); continue
        f.write_bytes(appel(f'/text-to-speech/{voix}', corps)); noter(dossier, len(m), len(m) / 1000 * tarif)
        print('Morceau', k + 1, 'sur', len(M), 'reçu')
    liste = dossier / 'morceaux.txt'; liste.write_text(''.join(f"file '{m.name}'\n" for m in morceaux), encoding='utf-8')
    subprocess.run([systeme.ffmpeg(), '-v', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', str(liste), '-c', 'copy', str(dossier / 'voix.mp3')], check=True)
    for m in [*morceaux, liste]: m.unlink(missing_ok=True)
    print('Voix enregistrée :', dossier / 'voix.mp3')

if __name__ == '__main__': main()
