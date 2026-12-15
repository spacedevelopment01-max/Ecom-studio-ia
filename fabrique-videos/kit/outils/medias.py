#!/usr/bin/env python3
"""Cherche et télécharge des vidéos ou des photos libres de droits (Pixabay) pour une vidéo. Gratuit.

  python3 outils/medias.py <dossier_video> "<recherche>" [--photo | --video] [--nombre 3] [--nom prefixe]

Par défaut, **des vidéos d'abord** (de vrais plans filmés, plus vivants qu'une photo) ; des photos seulement quand Pixabay n'a
pas de vidéo pour cette recherche. --photo : des photos seulement ; --video : des vidéos seulement.
La recherche marche mieux en anglais (« old bakery », « paris 1900 »). **Regarde chaque fichier** avant de l'utiliser : une
recherche peut ramener une personne, un logo, ou autre chose que le sujet. Pour une vidéo, regarde sa planche
(medias/apercus/<nom>.jpg : trois images, au début, au milieu et à la fin). Les fichiers vont dans <dossier>/medias/ ; la liste
(avec la page d'origine, l'auteur et la durée) est ajoutée à <dossier>/medias.json. Dans plans.tsx, recopie la ligne affichée :
<Media src="medias/<fichier>" /> pour une photo, <Media src="medias/<fichier>.mp4" duree={12.4} /> pour une vidéo (avec sa
durée, un plan plus long que la vidéo la reprend au début au lieu de rester figé).
Licence Pixabay : usage gratuit, y compris commercial, sans obligation de citer ; interdit de revendre les fichiers seuls
ou de montrer une personne reconnaissable de façon dégradante.
La clé (gratuite, sur pixabay.com › API) : variable PIXABAY_API_KEY, ou donnees/cle-pixabay.txt (rangée par la page).

  python3 outils/medias.py <dossier_video> "<recherche>" --commons [--nombre 3] [--nom prefixe]

--commons (3.17) : de **vraies images d'archives** prises sur Wikimédia Commons (gratuit, sans clé) : tableaux, gravures,
photos anciennes, documents, vrais objets d'une époque. Pour une histoire vraie, quand Pixabay ne montre pas la bonne chose
(un objet moderne pour une invention de 1810, une autre époque, un autre pays). Seules les images libres sont gardées
(domaine public, CC0, CC BY, CC BY-SA ; jamais « pas d'usage commercial » ni « pas de modification ») ; l'auteur et la licence
vont dans medias.json, et l'outil écrit la ligne de crédit à mettre dans la description de la publication quand la licence
le demande (CC BY, CC BY-SA). La recherche marche en anglais ou dans la langue du sujet (« Nicolas Appert jar »).
"""
import json, os, shutil, sys, subprocess, time, urllib.error, urllib.parse, urllib.request, pathlib
RACINE = pathlib.Path(__file__).resolve().parent.parent
sys.path.insert(0, str(RACINE / 'outils'))
import systeme
ENTETES = {'User-Agent': 'curl/8.5.0'}
DUREE_MIN = 5.0   # une vidéo plus courte se voit trop vite reprendre au début

def cle():
    c = os.environ.get('PIXABAY_API_KEY')
    f = RACINE / 'donnees' / 'cle-pixabay.txt'
    if not c and f.exists(): c = f.read_text(encoding='utf-8').strip()
    if not c: print("Clé Pixabay absente : l'utilisateur la colle dans la page (Coulisses › Argent et clés ; elle est gratuite)."); sys.exit(2)
    return c

def demander(base, p):
    req = urllib.request.Request(base + '?' + urllib.parse.urlencode(p), headers=ENTETES)
    return json.loads(urllib.request.urlopen(req, timeout=30).read()).get('hits', [])

LOURD = 15 * 1024 * 1024   # 3.17 (essai « plats-menteurs » : des vidéos de 81 Mo ont rempli le disque)
GARDE = 20.0               # secondes gardées d'une vidéo lourde : un plan n'en montre jamais autant

def alleger(f):
    """une vidéo de plus de 15 Mo est ramenée à ses 20 premières secondes, sans le son, 1080 points de haut au plus"""
    if f.stat().st_size <= LOURD: return
    tmp = f.with_name(f.stem + '.leger.mp4')
    r = subprocess.run([systeme.ffmpeg(), '-v', 'error', '-y', '-i', str(f), '-t', str(GARDE), '-an', '-vf', "scale=-2:'min(1080,ih)'",
                        '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '23', '-pix_fmt', 'yuv420p', str(tmp)], capture_output=True)
    if r.returncode == 0 and tmp.exists() and tmp.stat().st_size > 1000: tmp.replace(f)
    else: tmp.unlink(missing_ok=True)

def rendu_video(h):
    """le fichier vidéo à télécharger (taille moyenne, sinon une autre) et ses dimensions"""
    v = h.get('videos', {})
    for k in ('medium', 'large', 'small'):
        x = v.get(k) or {}
        if x.get('url'): return x['url'], int(x.get('width') or 0), int(x.get('height') or 0)
    return None, 0, 0

def ordre_videos(hits):
    """assez longues d'abord, puis verticales (le format des vidéos courtes), puis les plus longues"""
    def note(h):
        _, w, ht = rendu_video(h); d = float(h.get('duration') or 0)
        return (d >= DUREE_MIN, ht > w, min(d, 30))
    return sorted(hits, key=note, reverse=True)

def chercher(q, video, nombre):
    lang = 'fr' if any(ord(ch) > 127 for ch in q) else 'en'
    p = {'key': cle(), 'q': q, 'per_page': max(6, nombre * 4), 'safesearch': 'true', 'lang': lang}
    if video:
        hits = demander('https://pixabay.com/api/videos/', {**p, 'video_type': 'film'}) or demander('https://pixabay.com/api/videos/', p)
        hits = [h for h in ordre_videos(hits) if rendu_video(h)[0]]
        return hits[:nombre]
    hits = demander('https://pixabay.com/api/', {**p, 'image_type': 'photo', 'orientation': 'vertical'})
    if not hits: hits = demander('https://pixabay.com/api/', {**p, 'image_type': 'photo'})   # pas assez de photos verticales
    return hits[:nombre]

def planche(f, sortie, duree):
    """trois images de la vidéo (au début, au milieu, à la fin), côte à côte, pour la regarder comme une photo"""
    ff = systeme.ffmpeg(); morceaux = []
    for i, k in enumerate((0.12, 0.5, 0.88)):
        im = sortie.with_name(f'{sortie.stem}-{i}.jpg')
        subprocess.run([ff, '-v', 'error', '-y', '-ss', f'{max(0.0, duree * k):.2f}', '-i', str(f), '-frames:v', '1', '-vf', 'scale=-2:360', str(im)], check=False)
        if im.exists(): morceaux.append(im)
    if not morceaux: return False
    # côte à côte avec Pillow (le filtre hstack manque au FFmpeg du moteur vidéo, le seul de bien des clients)
    try:
        from PIL import Image
        I = [Image.open(m).convert('RGB') for m in morceaux]; h = min(i.height for i in I)
        I = [i if i.height == h else i.resize((round(i.width * h / i.height), h)) for i in I]
        G = Image.new('RGB', (sum(i.width for i in I), h))
        x = 0
        for i in I: G.paste(i, (x, 0)); x += i.width
        G.save(sortie, quality=85); ok = True
    except Exception:
        ok = False
        try: shutil.copyfile(morceaux[len(morceaux) // 2], sortie); ok = True   # sans Pillow : l'image du milieu
        except OSError: pass
    for m in morceaux: m.unlink(missing_ok=True)
    return ok and sortie.exists()

def telecharger(src, f, entetes=None):
    """télécharge un fichier en entier (3 essais : un gros fichier vidéo peut être coupé en route) ; False s'il n'arrive pas"""
    for essai in range(3):
        try:
            with urllib.request.urlopen(urllib.request.Request(src, headers=entetes or ENTETES), timeout=180) as r, open(f, 'wb') as o:
                attendu = int(r.headers.get('Content-Length') or 0); n = 0
                while True:
                    b = r.read(1 << 20)
                    if not b: break
                    o.write(b); n += len(b)
            if not attendu or n == attendu: return True
        except Exception:
            pass
    f.unlink(missing_ok=True)
    return False

ENTETES_COMMONS = {'User-Agent': 'Clap/3.17 (https://clapshorts.fr; contact@clapshorts.fr) images'}   # Wikimédia refuse une signature sans contact
LIBRES = ('public domain', 'pd', 'cc0', 'cc by', 'cc-by', 'cc by-sa', 'cc-by-sa', 'no restrictions')

def sans_html(t):
    import re, html
    return re.sub(r'\s+', ' ', html.unescape(re.sub(r'<[^>]+>', '', t or ''))).strip()

def chercher_commons(q, nombre):
    """images libres de Wikimédia Commons : [{src, page, auteur, licence, credit, titre}]"""
    p = urllib.parse.urlencode({'action': 'query', 'format': 'json', 'generator': 'search', 'gsrnamespace': 6,
                                'gsrsearch': f'{q} filetype:bitmap', 'gsrlimit': 20, 'prop': 'imageinfo',
                                'iiprop': 'url|extmetadata|size|mime', 'iiurlwidth': 1280})   # tailles de vignettes standard de Wikimédia (960, 1280, 1920) : les autres sont refusées
    req = urllib.request.Request('https://commons.wikimedia.org/w/api.php?' + p, headers=ENTETES_COMMONS)
    for attente in (15, 45, None):       # Wikimédia ralentit parfois les demandes trop rapprochées (« 429 ») : on patiente
        try:
            with urllib.request.urlopen(req, timeout=60) as r: pages = json.load(r).get('query', {}).get('pages', {})
            break
        except urllib.error.HTTPError as e:
            if e.code != 429 or attente is None: raise
            print(f'Wikimédia demande de patienter : j’attends {attente} s.', flush=True); time.sleep(attente)
    res = []
    for pg in sorted(pages.values(), key=lambda x: x.get('index', 0)):
        ii = (pg.get('imageinfo') or [{}])[0]; m = ii.get('extmetadata', {})
        lic = sans_html(m.get('LicenseShortName', {}).get('value', '')); l = lic.lower()
        if ii.get('mime') not in ('image/jpeg', 'image/png') or (ii.get('width') or 0) < 700: continue
        if not l or 'nc' in l.replace('-', ' ').split() or 'nd' in l.replace('-', ' ').split() or not any(x in l for x in LIBRES): continue
        auteur = sans_html(m.get('Artist', {}).get('value', ''))[:120] or 'auteur inconnu'
        demande = 'by' in l.replace('-', ' ').split() or l.startswith('cc by')
        res.append({'src': ii.get('thumburl') or ii.get('url'), 'page': ii.get('descriptionurl'), 'auteur': auteur, 'licence': lic,
                    'credit': f'{auteur}, {lic}, Wikimedia Commons' if demande else '',
                    'titre': pg.get('title', '').replace('File:', '')})
        if len(res) >= nombre: break
    return res

def vraie_extension(f):
    """le nom du fichier suit ce qu'il contient vraiment (PNG ou JPEG), quel que soit le nom donné par la source"""
    try: tete = f.read_bytes()[:8]
    except Exception: return f
    ext = '.png' if tete.startswith(b'\x89PNG') else '.jpg' if tete.startswith(b'\xff\xd8') else f.suffix
    if ext == f.suffix: return f
    g = f.with_suffix(ext); f.replace(g); return g

def sans_accents(t):
    import unicodedata
    return ''.join(c for c in unicodedata.normalize('NFKD', t) if not unicodedata.combining(c))

def recherches_commons(q):
    """3.29 (essai « le 49.3 » : « Michel Rocard Premier ministre » ne trouvait rien) : la recherche telle quelle, puis sans
    accents, puis avec de moins en moins de mots (jamais moins de deux), pour qu'un nom propre suivi de sa fonction trouve sa photo"""
    res = []
    for x in (q, sans_accents(q)):
        mots = x.split()
        for n in range(len(mots), 1, -1):
            r = ' '.join(mots[:n])
            if r not in res: res.append(r)
        if len(mots) == 1 and x not in res: res.append(x)
    return res

def commons(d, q, nombre, prefixe, liste, deja):
    hits = []
    for r in recherches_commons(q):
        try: hits = chercher_commons(r, nombre)
        except Exception as e: print(f'Wikimédia Commons ne répond pas ({e}) : réessaie plus tard ou prends une autre source.'); return
        if hits:
            if r != q: print(f'Rien pour « {q} » : j’ai trouvé avec « {r} ».')
            break
    if not hits: print(f'Rien de libre trouvé sur Wikimédia Commons pour « {q} » : essaie d’autres mots (anglais, ou la langue du sujet).'); return
    for i, h in enumerate(hits, 1):
        if h['page'] in deja:
            print(f'{deja[h["page"]]["fichier"]}  ({h["titre"]}) : déjà téléchargé (même image) ; dans plans.tsx : <Media src="{deja[h["page"]]["fichier"]}" />'); continue
        ext = '.png' if h['src'].lower().endswith('.png') else '.jpg'
        nom = f'{prefixe}-c{i}{ext}'; f = d / 'medias' / nom
        time.sleep(1)
        if not telecharger(h['src'], f, ENTETES_COMMONS): print(f'medias/{nom} : le téléchargement n’a pas abouti, je passe au suivant.'); continue
        f, nom = vraie_extension(f), vraie_extension(f).name   # 3.17 : une image PNG (transparente) rangée sous un nom en .jpg trompait le moteur
        x = {'fichier': 'medias/' + nom, 'recherche': q, 'page': h['page'], 'auteur': h['auteur'], 'licence': h['licence'],
             'source': 'Wikimedia Commons', 'type': 'photo', 'titre': h['titre']}   # 3.29 : le titre du fichier, pour vérifier qui est sur la photo
        if h['credit']: x['credit'] = h['credit']
        liste.append(x); deja[h['page']] = x
        print(f'medias/{nom}  ({h["titre"]}) : {h["licence"]}' + (f' ; crédit à mettre dans la description : « {h["credit"]} »' if h['credit'] else ' ; aucun crédit obligatoire')
              + f' ; dans plans.tsx : <Media src="medias/{nom}" />')
        (d / 'medias.json').write_text(json.dumps(liste, ensure_ascii=False, indent=1), encoding='utf-8')

def main():
    a = sys.argv[1:]
    if len(a) < 2: print(__doc__); sys.exit(1)
    d = pathlib.Path(a[0]); q = a[1]
    nombre = int(a[a.index('--nombre') + 1]) if '--nombre' in a else 3
    # 3.29 : un nom de fichier sans accent (« elisabeth-borne-c1.jpg »), lu pareil sur tous les ordinateurs
    prefixe = a[a.index('--nom') + 1] if '--nom' in a else ''.join(ch for ch in sans_accents(q).lower().replace(' ', '-') if (ch.isascii() and ch.isalnum()) or ch == '-')[:24]
    (d / 'medias').mkdir(parents=True, exist_ok=True)
    liste = json.loads((d / 'medias.json').read_text(encoding='utf-8')) if (d / 'medias.json').exists() else []
    # 3.17 (essai « col-dyatlov » : 4 copies de 50 Mo du même film) : la liste oublie les fichiers effacés, et un film ou une
    # photo déjà téléchargés (même page Pixabay) ne se retéléchargent pas : l'outil redonne le fichier qu'on a déjà
    liste = [x for x in liste if (d / x.get('fichier', '')).exists()]
    deja = {x.get('page'): x for x in liste if x.get('page')}
    if '--commons' in a: return commons(d, q, nombre, prefixe, liste, deja)
    if '--photo' in a: video = False; hits = chercher(q, False, nombre)
    else:
        video = True; hits = chercher(q, True, nombre)
        if not hits and '--video' not in a:
            print(f'Pas de vidéo pour « {q} » : je prends des photos.'); video = False; hits = chercher(q, False, nombre)
    if not hits: print(f'Rien trouvé pour « {q} » : essaie d’autres mots (en anglais).'); return
    for i, h in enumerate(hits, 1):
        if video: src, w, ht = rendu_video(h); ext = '.mp4'
        else: src = h.get('largeImageURL') or h.get('webformatURL'); ext = '.jpg'
        if not src: continue
        if h.get('pageURL') and h.get('pageURL') in deja:
            x = deja[h.get('pageURL')]
            print(f'{x["fichier"]}  ({h.get("tags", "")}) : déjà téléchargé (même image) ; dans plans.tsx : <Media src="{x["fichier"]}"'
                  + (f' duree={{{x["duree"]:.1f}}}' if x.get('duree') else '') + ' />')
            continue
        nom = f'{prefixe}-{i}{ext}'; f = d / 'medias' / nom
        if not telecharger(src, f): print(f'medias/{nom} : le téléchargement n’a pas abouti (3 essais), je passe au suivant.'); continue
        x = {'fichier': 'medias/' + nom, 'recherche': q, 'page': h.get('pageURL'), 'auteur': h.get('user'), 'type': 'video' if video else 'photo'}
        if video:
            alleger(f)
            try: duree = round(systeme.duree(f), 1)
            except Exception: duree = float(h.get('duration') or 0)
            x['duree'] = duree
            ap = d / 'medias' / 'apercus' / (pathlib.Path(nom).stem + '.jpg'); ap.parent.mkdir(exist_ok=True)
            vu = planche(f, ap, duree)
            forme = 'verticale' if ht > w else 'horizontale (recadrée au centre)'
            print(f'medias/{nom}  ({h.get("tags", "")}) : vidéo de {duree:.1f} s, {forme}'
                  + (f' ; regarde medias/apercus/{ap.name}' if vu else '')
                  + f' ; dans plans.tsx : <Media src="medias/{nom}" duree={{{duree:.1f}}} />')
        else:
            print(f'medias/{nom}  ({h.get("tags", "")}) : photo ; dans plans.tsx : <Media src="medias/{nom}" />')
        liste.append(x)
        if x.get('page'): deja[x['page']] = x
        (d / 'medias.json').write_text(json.dumps(liste, ensure_ascii=False, indent=1), encoding='utf-8')

if __name__ == '__main__': main()
