#!/usr/bin/env python3
"""Les comptes de l'utilisateur (une chaîne = un compte). Chaque compte a son dossier donnees/comptes/<id>/ :
etat.json (ce que la page affiche), gouts.md (goûts de cette chaîne), depenses.json, reglages.json (sa voix),
videos/, statistiques/, voix/. Ce qui est commun à tous les comptes reste dans donnees/ : gouts.md (goûts valables
partout), credits.json (crédits ElevenLabs), reglages.json (réglages de départ d'un nouveau compte).

  python3 outils/comptes.py preparer          -> crée le premier compte, ou range une ancienne installation (sans risque)
  python3 outils/comptes.py liste             -> les comptes et le compte ouvert
  python3 outils/comptes.py creer "Nom"       -> crée un compte et l'ouvre ; affiche son identifiant
  python3 outils/comptes.py choisir <id>      -> ouvre ce compte
  python3 outils/comptes.py dossier [<id>]    -> chemin du dossier du compte (par défaut le compte ouvert)
"""
import json, os, re, shutil, sys, time, unicodedata, pathlib
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from systeme import lire_texte
D = pathlib.Path(__file__).resolve().parent.parent / 'donnees'
LISTE = D / 'comptes.json'
SOUS = ('videos', 'statistiques', 'voix')

def lire_liste():
    try: return json.loads(lire_texte(LISTE))
    except Exception: return {'actif': None, 'comptes': []}
def ecrire_json(p, o):
    p = pathlib.Path(p); tmp = p.with_suffix('.tmp'); tmp.write_text(json.dumps(o, ensure_ascii=False, indent=1), encoding='utf-8'); os.replace(tmp, p)
def ecrire_liste(l): ecrire_json(LISTE, l)
def slug(nom):
    s = unicodedata.normalize('NFKD', nom).encode('ascii', 'ignore').decode().lower()
    return re.sub(r'[^a-z0-9]+', '-', s).strip('-')[:30] or 'compte'
def dossier(id=None):
    l = lire_liste(); id = id or os.environ.get('BOBINE_COMPTE') or l.get('actif')
    if not id or not any(c['id'] == id for c in l['comptes']):
        sys.exit(f"Compte inconnu : {id!r}. Comptes : {[c['id'] for c in l['comptes']]}")
    return D / 'comptes' / id

def _nouveau_dossier(nom, l):
    base = slug(nom); id = base; n = 2
    while (D / 'comptes' / id).exists() or any(c['id'] == id for c in l['comptes']): id = f'{base}-{n}'; n += 1
    d = D / 'comptes' / id; d.mkdir(parents=True)
    for s in SOUS: (d / s).mkdir(exist_ok=True)
    if (D / 'reglages.json').exists(): shutil.copy(D / 'reglages.json', d / 'reglages.json')
    return id, d

def creer(nom):
    l = lire_liste(); id, d = _nouveau_dossier(nom, l)
    e = json.loads((D / 'etat-depart.json').read_text(encoding='utf-8'))
    # Le kit est déjà vérifié sur cet ordinateur : le nouveau compte commence directement à « Ta chaîne ».
    for c in l['comptes']:
        try:
            k = json.loads(lire_texte(D / 'comptes' / c['id'] / 'etat.json')).get('mise_en_route', {}).get('kit')
            if k and all(k.values()): e['mise_en_route'] = {'etape': 2, 'kit': k}; break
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

def preparer():
    reparer_encodage()
    l = lire_liste()
    if l['comptes']:
        for c in l['comptes']:
            for s in SOUS: (D / 'comptes' / c['id'] / s).mkdir(parents=True, exist_ok=True)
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
    else: print(__doc__)
