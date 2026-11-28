#!/usr/bin/env python3
"""Cherche et télécharge des photos ou des vidéos libres de droits (Pixabay) pour une vidéo. Gratuit.

  python3 outils/medias.py <dossier_video> "<recherche>" [--video] [--nombre 3] [--nom prefixe]

La recherche marche mieux en anglais (« old bakery », « paris 1900 »). **Regarde chaque image** avant de
l'utiliser : une recherche peut ramener une personne, un logo, ou autre chose que le sujet. Les fichiers vont dans <dossier>/medias/ ; la liste
(avec la page d'origine et l'auteur) est ajoutée à <dossier>/medias.json. Dans plans.tsx : <Media src="medias/<fichier>" />.
Licence Pixabay : usage gratuit, y compris commercial, sans obligation de citer ; interdit de revendre les fichiers seuls
ou de montrer une personne reconnaissable de façon dégradante.
La clé (gratuite, sur pixabay.com › API) : variable PIXABAY_API_KEY, ou donnees/cle-pixabay.txt (rangée par la page).
"""
import json, os, sys, urllib.parse, urllib.request, pathlib
RACINE = pathlib.Path(__file__).resolve().parent.parent
ENTETES = {'User-Agent': 'curl/8.5.0'}

def cle():
    c = os.environ.get('PIXABAY_API_KEY')
    f = RACINE / 'donnees' / 'cle-pixabay.txt'
    if not c and f.exists(): c = f.read_text(encoding='utf-8').strip()
    if not c: print("Clé Pixabay absente : l'utilisateur la colle dans la page (Aide › Ma clé Pixabay, gratuite)."); sys.exit(2)
    return c

def chercher(q, video, nombre):
    base = 'https://pixabay.com/api/videos/' if video else 'https://pixabay.com/api/'
    p = {'key': cle(), 'q': q, 'per_page': max(3, nombre * 3), 'safesearch': 'true', 'lang': 'fr' if any(ord(ch) > 127 for ch in q) else 'en'}
    if not video: p.update({'image_type': 'photo', 'orientation': 'vertical'})
    req = urllib.request.Request(base + '?' + urllib.parse.urlencode(p), headers=ENTETES)
    hits = json.loads(urllib.request.urlopen(req, timeout=30).read()).get('hits', [])
    if not hits and not video:  # pas assez de photos verticales : on accepte toutes les orientations
        p.pop('orientation'); req = urllib.request.Request(base + '?' + urllib.parse.urlencode(p), headers=ENTETES)
        hits = json.loads(urllib.request.urlopen(req, timeout=30).read()).get('hits', [])
    return hits[:nombre]

def main():
    a = sys.argv[1:]
    if len(a) < 2: print(__doc__); sys.exit(1)
    d = pathlib.Path(a[0]); q = a[1]; video = '--video' in a
    nombre = int(a[a.index('--nombre') + 1]) if '--nombre' in a else 3
    prefixe = a[a.index('--nom') + 1] if '--nom' in a else ''.join(ch for ch in q.lower().replace(' ', '-') if ch.isalnum() or ch == '-')[:24]
    (d / 'medias').mkdir(parents=True, exist_ok=True)
    liste = json.loads((d / 'medias.json').read_text(encoding='utf-8')) if (d / 'medias.json').exists() else []
    hits = chercher(q, video, nombre)
    if not hits: print(f'Rien trouvé pour « {q} » : essaie d’autres mots (en anglais).'); return
    for i, h in enumerate(hits, 1):
        if video:
            v = h.get('videos', {}); src = (v.get('medium') or {}).get('url') or (v.get('small') or {}).get('url') or (v.get('large') or {}).get('url'); ext = '.mp4'
        else:
            src = h.get('largeImageURL') or h.get('webformatURL'); ext = '.jpg'
        if not src: continue
        nom = f'{prefixe}-{i}{ext}'
        data = urllib.request.urlopen(urllib.request.Request(src, headers=ENTETES), timeout=120).read()
        (d / 'medias' / nom).write_bytes(data)
        liste.append({'fichier': 'medias/' + nom, 'recherche': q, 'page': h.get('pageURL'), 'auteur': h.get('user'), 'type': 'video' if video else 'photo'})
        print(f'medias/{nom}  ({h.get("tags", "")})')
    (d / 'medias.json').write_text(json.dumps(liste, ensure_ascii=False, indent=1), encoding='utf-8')

if __name__ == '__main__': main()
