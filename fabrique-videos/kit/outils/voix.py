#!/usr/bin/env python3
"""Fabrique la voix d'une vidéo chez ElevenLabs.

  python3 outils/voix.py donnees/comptes/<compte>/videos/<id>  -> affiche seulement le prix estimé, ne dépense rien
  python3 outils/voix.py donnees/comptes/<compte>/videos/<id> --oui -> fabrique la voix (payant)
  python3 outils/voix.py --credits                      -> lit les crédits ElevenLabs restants et les écrit dans donnees/credits.json (gratuit)
  python3 outils/voix.py --voix-du-compte               -> liste les voix disponibles sur le compte ElevenLabs (gratuit)

Narration : le dossier contient texte_joue.txt (texte avec indications de jeu entre crochets).
Sketch à plusieurs voix : le dossier contient dialogue.json = [{"voix": "<id>", "texte": "[indication] réplique"}, …] ;
il est envoyé par morceaux de 7 répliques (au-delà, le modèle mélange et répète) puis recollé dans voix.mp3.
Options : --voix <id>, --modele <modèle> (par défaut ceux du reglages.json du compte de la vidéo).
La clé se lit dans la variable d'environnement ELEVENLABS_API_KEY ; elle n'est jamais affichée ni écrite.
"""
import json, os, sys, urllib.request, urllib.error, pathlib, subprocess

RACINE = pathlib.Path(__file__).resolve().parent.parent
API = 'https://api.elevenlabs.io/v1'
def compte_de(dossier):
    # donnees/comptes/<compte>/videos/<id> -> donnees/comptes/<compte>
    return pathlib.Path(dossier).resolve().parent.parent
def reglages(dossier=None):
    for p in ([compte_de(dossier) / 'reglages.json'] if dossier else []) + [RACINE / 'donnees' / 'reglages.json']:
        if p.exists(): return json.loads(p.read_text())
    return {}
def cle():
    c = os.environ.get('ELEVENLABS_API_KEY')
    if not c: print("ELEVENLABS_API_KEY absente : l'utilisateur doit la définir (voir README)."); sys.exit(2)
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

def noter(dossier, n, prix, quoi='voix'):
    dep = compte_de(dossier) / 'depenses.json'
    L = json.loads(dep.read_text()) if dep.exists() else []
    L.append({'video': dossier.name, 'quoi': quoi, 'caracteres': n, 'euros_estimes': round(prix, 2)})
    dep.write_text(json.dumps(L, ensure_ascii=False, indent=1))

def main():
    args = sys.argv[1:]
    if not args: print(__doc__); sys.exit(1)
    r = reglages()
    if args[0] == '--credits':
        s = json.loads(appel('/user/subscription'))
        info = {'utilises': s.get('character_count'), 'limite': s.get('character_limit'), 'renouvellement': s.get('next_character_count_reset_unix')}
        (RACINE / 'donnees' / 'credits.json').write_text(json.dumps(info))
        print(f"Crédits : {info['utilises']} caractères utilisés sur {info['limite']}."); return
    if args[0] == '--voix-du-compte':
        for v in json.loads(appel('/voices')).get('voices', []):
            print(f"{v['voice_id']}  {v['name']}  — {(v.get('labels') or {})}"); return
    dossier = pathlib.Path(args[0]); r = reglages(dossier)
    voix = args[args.index('--voix') + 1] if '--voix' in args else r.get('voix', {}).get('id', 'MBIQRZjHPU6xEjGuB3b8')
    modele = args[args.index('--modele') + 1] if '--modele' in args else r.get('voix', {}).get('modele', 'eleven_v4')
    tarif = r.get('prix_pour_1000_caracteres', 0.30)
    dialogue = dossier / 'dialogue.json'
    if dialogue.exists():
        L = json.loads(dialogue.read_text()); n = sum(len(x['texte']) for x in L); prix = n / 1000 * tarif
        print(f"Dialogue : {len(L)} répliques, {n} caractères, en {(len(L) + 6) // 7} morceaux. Prix estimé : environ {prix:.2f} €.")
        if '--oui' not in args: print("Rien n'a été dépensé. Relancer avec --oui après l'accord écrit de l'utilisateur."); return
        morceaux = []
        for k in range(0, len(L), 7):
            corps = {'inputs': [{'text': x['texte'], 'voice_id': x['voix']} for x in L[k:k + 7]], 'model_id': modele,
                     'language_code': r.get('langue', 'fr'), 'settings': {'stability': 0.0}}
            f = dossier / f'morceau_{k // 7}.mp3'; f.write_bytes(appel('/text-to-dialogue', corps)); morceaux.append(f)
            print('Morceau', k // 7, 'reçu')
        liste = dossier / 'morceaux.txt'; liste.write_text(''.join(f"file '{m.name}'\n" for m in morceaux))
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', str(liste), '-c', 'copy', str(dossier / 'voix.mp3')], check=True)
        noter(dossier, n, prix, 'dialogue'); print('Voix enregistrée :', dossier / 'voix.mp3'); return
    texte = (dossier / 'texte_joue.txt').read_text(); n = len(texte); prix = n / 1000 * tarif
    print(f"Texte : {n} caractères. Prix estimé : environ {prix:.2f} €. Voix {voix}, modèle {modele}.")
    if '--oui' not in args: print("Rien n'a été dépensé. Relancer avec --oui après l'accord écrit de l'utilisateur."); return
    audio = appel(f'/text-to-speech/{voix}', {'text': texte, 'model_id': modele, 'language_code': r.get('langue', 'fr'),
                                                'voice_settings': {'stability': 0.0, 'similarity_boost': 0.8}})
    (dossier / 'voix.mp3').write_bytes(audio); noter(dossier, n, prix)
    print('Voix enregistrée :', dossier / 'voix.mp3')

if __name__ == '__main__': main()
