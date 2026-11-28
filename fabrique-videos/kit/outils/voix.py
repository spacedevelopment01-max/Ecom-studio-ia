#!/usr/bin/env python3
"""Fabrique la voix d'une vidéo chez ElevenLabs.

  python3 outils/voix.py donnees/videos/<id>            -> affiche seulement le prix estimé, ne dépense rien
  python3 outils/voix.py donnees/videos/<id> --oui      -> fabrique la voix (payant)

Le dossier doit contenir texte_joue.txt (le texte avec les indications de jeu entre crochets).
Options : --voix <identifiant> (par défaut celle de reglages.json), --modele <modèle> (par défaut eleven_v4).
La clé se lit dans la variable d'environnement ELEVENLABS_API_KEY ; elle n'est jamais écrite nulle part.
"""
import json, os, sys, urllib.request, pathlib

RACINE = pathlib.Path(__file__).resolve().parent.parent
def reglages():
    p = RACINE / 'donnees' / 'reglages.json'
    return json.loads(p.read_text()) if p.exists() else {}

def main():
    if len(sys.argv) < 2: print(__doc__); sys.exit(1)
    dossier = pathlib.Path(sys.argv[1])
    args = sys.argv[2:]
    r = reglages()
    voix = args[args.index('--voix') + 1] if '--voix' in args else r.get('voix', {}).get('id', 'MBIQRZjHPU6xEjGuB3b8')
    modele = args[args.index('--modele') + 1] if '--modele' in args else r.get('voix', {}).get('modele', 'eleven_v4')
    texte = (dossier / 'texte_joue.txt').read_text()
    n = len(texte)
    prix = n / 1000 * r.get('prix_pour_1000_caracteres', 0.30)
    print(f"Texte : {n} caractères. Prix estimé : environ {prix:.2f} €. Voix {voix}, modèle {modele}.")
    if '--oui' not in args:
        print("Rien n'a été dépensé. Relancer avec --oui après l'accord écrit de l'utilisateur."); return
    cle = os.environ.get('ELEVENLABS_API_KEY')
    if not cle: print("ELEVENLABS_API_KEY absente : l'utilisateur doit la saisir (voir README)."); sys.exit(2)
    corps = json.dumps({'text': texte, 'model_id': modele, 'language_code': r.get('langue', 'fr'),
                        'voice_settings': {'stability': 0.0, 'similarity_boost': 0.8}}).encode()
    req = urllib.request.Request(f'https://api.elevenlabs.io/v1/text-to-speech/{voix}', data=corps, method='POST',
                                 headers={'xi-api-key': cle, 'Content-Type': 'application/json'})
    try:
        audio = urllib.request.urlopen(req, timeout=300).read()
    except urllib.error.HTTPError as e:
        print('ElevenLabs a refusé :', e.code, e.read()[:300].decode(errors='ignore'))
        print("Ne pas relancer tout seul : demander à l'utilisateur."); sys.exit(3)
    (dossier / 'voix.mp3').write_bytes(audio)
    dep = RACINE / 'donnees' / 'depenses.json'
    L = json.loads(dep.read_text()) if dep.exists() else []
    L.append({'video': dossier.name, 'quoi': 'voix', 'caracteres': n, 'euros_estimes': round(prix, 2)})
    dep.write_text(json.dumps(L, ensure_ascii=False, indent=1))
    print('Voix enregistrée :', dossier / 'voix.mp3')

if __name__ == '__main__': main()
