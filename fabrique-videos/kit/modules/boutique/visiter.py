#!/usr/bin/env python3
"""« Pub de ma boutique » : visite la boutique en ligne de l'utilisateur et range dans la vidéo tout ce qu'il faut pour sa pub.
Gratuit (le navigateur de rendu de Clap, sur l'ordinateur ; aucune IA, rien de payant).

  python3 modules/boutique/visiter.py <dossier_video> <adresse de la boutique> [--produits 3]

Résultat dans <dossier_video>/medias/boutique/ :
  boutique.json      ce qu'on lit sur le site (nom, titres, boutons, produits, couleurs, polices, images, vidéos)
  ecran-01.jpg…      l'écran du téléphone de haut en bas ; page-entiere.jpg (toute la page, pour la faire défiler)
  ordinateur.jpg     le haut du site sur un ordinateur ; produit-<n>.jpg : le haut de quelques pages produit
  images/            les plus grandes images du site, son logo (logo.*), son image de partage
  couleurs.json      les couleurs de la marque : celles du site (CSS) et celles qu'on voit le plus sur l'écran
  lecture.md         TOUT le texte du site, partie par partie (accueil, pages « à propos », questions, offres, produits) :
                     c'est ce que tu lis pour comprendre la boutique avant d'écrire (lecture.json : la même chose, avec les images)
  polices/           les vraies polices du site ; polices.json dit leur nom, leur graisse et leur fichier
Dans plans.tsx : <Telephone src="medias/boutique/page-entiere.jpg" … /> (voir moteur/src/modules/boutique).
Regarde CHAQUE capture avant de t'en servir : un bandeau de cookies resté ouvert, une fenêtre surgie ou une page vide se
refont (relance l'outil) ou ne se montrent pas.
"""
import json, pathlib, subprocess, sys, colorsys
RACINE = pathlib.Path(__file__).resolve().parents[2]
sys.path.insert(0, str(RACINE / 'outils'))
import systeme, moteur


def hexa(rgb): return '#%02x%02x%02x' % tuple(int(x) for x in rgb[:3])


def css_en_hexa(c):
    try:
        v = [float(x) for x in c[c.index('(') + 1:c.index(')')].split(',')[:3]]
        return hexa(v)
    except Exception: return None


def couleurs_image(f, n=6):
    """les couleurs qu'on voit le plus sur une capture (Pillow), des plus présentes aux moins présentes"""
    try:
        from PIL import Image
        im = Image.open(f).convert('RGB'); im.thumbnail((200, 400))
        q = im.quantize(colors=12, method=Image.Quantize.MEDIANCUT); pal = q.getpalette(); tot = im.width * im.height
        res = []
        for nb, i in sorted(q.getcolors(), reverse=True):
            r, g, b = pal[i * 3:i * 3 + 3]; h, l, s = colorsys.rgb_to_hls(r / 255, g / 255, b / 255)
            res.append({'couleur': hexa((r, g, b)), 'part': round(nb / tot, 3), 'vive': round(s * (1 - abs(2 * l - 1)), 2)})
        return res[:n]
    except Exception as e: return [{'erreur': str(e)}]


def detourer(f, sortie, tol=28):
    """retire le fond uni autour d'un logo (la couleur des bords, depuis les coins) : un PNG sans rectangle autour"""
    try:
        from PIL import Image, ImageDraw
        im = Image.open(f).convert('RGBA'); l, h = im.size; px = im.load()
        bords = [px[x, y][:3] for x, y in [(0, 0), (l - 1, 0), (0, h - 1), (l - 1, h - 1)]]
        fond = tuple(sorted(c[i] for c in bords)[2] for i in range(3))
        masque = Image.new('L', im.size, 0); vu = set(); pile = [(0, 0), (l - 1, 0), (0, h - 1), (l - 1, h - 1)]
        proche = lambda c: sum(abs(c[i] - fond[i]) for i in range(3)) <= tol * 3
        while pile:
            x, y = pile.pop()
            if (x, y) in vu or not (0 <= x < l and 0 <= y < h): continue
            vu.add((x, y))
            if not proche(px[x, y]): continue
            masque.putpixel((x, y), 255); pile += [(x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)]
        for (x, y) in vu:
            if masque.getpixel((x, y)): px[x, y] = (*px[x, y][:3], 0)
        boite = im.getbbox()
        (im.crop(boite) if boite else im).save(sortie)
        return True
    except Exception: return False


def nom_police(f):
    """le nom de famille, la graisse et le style d'un fichier de police (fontTools ; None si illisible)"""
    try:
        from fontTools.ttLib import TTFont
        t = TTFont(str(f), lazy=True); n = t['name']
        fam = n.getDebugName(16) or n.getDebugName(1); sous = (n.getDebugName(17) or n.getDebugName(2) or '').lower()
        poids = t['OS/2'].usWeightClass if 'OS/2' in t else 400
        return {'famille': fam, 'poids': int(poids), 'style': 'italic' if 'italic' in sous or 'oblique' in sous else 'normal'}
    except Exception: return None


def lecture_md(B, L):
    """la lecture du site en texte simple, partie par partie"""
    out = [f"# {B.get('site') or B.get('titre') or ''} ({B.get('adresse')})", '', f"Titre de la page : {B.get('titre')}", f"Description : {B.get('description')}", '']
    def parties(P, y=True):
        for x in P or []:
            out.append(('#' * min(4, (x.get('niveau') or 1) + 1)) + ' ' + (x.get('titre') or '(sans titre)') + (f"   [à {x.get('y')} px du haut de la page]" if y else ''))
            out.extend(x.get('textes') or []); out.extend('- ' + l for l in x.get('listes') or [])
            if x.get('boutons'): out.append('Boutons : ' + ' / '.join(x['boutons']))
            if x.get('images'): out.append('Images : ' + ' ; '.join((i.get('alt') or '(sans texte)') + (' [vidéo]' if i.get('video') else '') for i in x['images']))
            out.append('')
    out.append('## Page d’accueil'); parties((L.get('accueil') or {}).get('parties'))
    for a in L.get('autres') or []:
        out.append(f"## Page : {a.get('titre')} ({a.get('adresse')}) — capture {a.get('capture')}"); parties(a.get('parties'), False)
    for p in B.get('produits_pages') or []:
        out.append(f"## Produit : {p.get('nom')} ({p.get('adresse')}) — prix affiché : {p.get('prix')} — capture {p.get('capture')}")
        if p.get('description'): out.append(p['description'])
        parties(p.get('parties'), False)
    if B.get('produits'):
        out.append('## Produits décrits par le site (données structurées)')
        out.extend(f"- {x.get('nom')} : {x.get('prix')} {x.get('devise') or ''} — {x.get('description')}" for x in B['produits'])
    return '\n'.join(out)


def main():
    a = sys.argv[1:]
    if len(a) < 2: print(__doc__); sys.exit(2)
    D = pathlib.Path(a[0]); url = a[1].strip()
    if not url.startswith('http'): url = 'https://' + url
    n = a[a.index('--produits') + 1] if '--produits' in a else '3'
    S = D / 'medias' / 'boutique'; S.mkdir(parents=True, exist_ok=True)
    nav = moteur.navigateur()
    if not nav: print('Le navigateur de rendu manque : lance python3 outils/moteur.py --reparer, puis recommence.'); sys.exit(3)
    r = subprocess.run([systeme.node(), str(pathlib.Path(__file__).with_name('visiter.mjs')), nav, url, str(S), n],
                       capture_output=True, text=True, timeout=300, errors='replace')
    if r.returncode != 0 or not (S / 'boutique.json').exists():
        print('La visite de la boutique n’a pas marché :', (r.stderr or r.stdout).strip()[-400:]); sys.exit(1)
    B = json.loads((S / 'boutique.json').read_text(encoding='utf-8'))
    c = B.get('couleurs') or {}
    couleurs = {'site': {'fonds': [css_en_hexa(x['valeur']) for x in c.get('fonds', [])],
                         'boutons': [{'fond': css_en_hexa(x['valeur'].split('|')[0]), 'texte': css_en_hexa(x['valeur'].split('|')[1])} for x in c.get('boutons', [])],
                         'titres': [css_en_hexa(x['valeur']) for x in c.get('titres', [])], 'theme': c.get('theme')},
                'ecran': couleurs_image(S / 'ecran-01.jpg'), 'polices': B.get('polices')}
    polices = []
    for x in B.get('polices_fichiers') or []:
        n = {'famille': x.get('famille'), 'poids': x.get('poids') or '400', 'style': x.get('style') or 'normal'} if x.get('famille') else nom_police(S / x['fichier'])
        if n and n['famille']: polices.append({**n, 'fichier': 'medias/boutique/' + x['fichier'].replace('\\', '/')})
    (S / 'polices.json').write_text(json.dumps(polices, ensure_ascii=False, indent=1), encoding='utf-8')
    couleurs['polices_fichiers'] = polices
    try: L = json.loads((S / 'lecture.json').read_text(encoding='utf-8'))
    except Exception: L = {}
    (S / 'lecture.md').write_text(lecture_md(B, L), encoding='utf-8')
    (S / 'couleurs.json').write_text(json.dumps(couleurs, ensure_ascii=False, indent=1), encoding='utf-8')
    lc = S / 'images' / 'logo-capture.png'
    if lc.exists() and detourer(lc, S / 'images' / 'logo-detoure.png'): B['logo_detoure'] = 'images/logo-detoure.png'
    print(r.stdout.strip())
    print('Boutique :', B.get('site') or B.get('titre'), '|', B.get('adresse'))
    print('Titres :', ' / '.join((B.get('h1') or []) + (B.get('h2') or [])[:6]))
    print('Boutons :', ' / '.join(B.get('boutons') or []))
    print('Couleurs du site :', couleurs['site']['boutons'][:3], couleurs['site']['fonds'][:3])
    print('Couleurs à l’écran :', [x.get('couleur') for x in couleurs['ecran']])
    print('Polices :', B.get('polices'), '| fichiers :', ', '.join(f"{p['famille']} {p['poids']}{' italique' if p['style'] == 'italic' else ''}" for p in polices) or 'aucun')
    print('Lecture du site : lecture.md (', len((L.get('accueil') or {}).get('parties') or []), 'parties sur l’accueil,', len(L.get('autres') or []), 'autres pages lues )')
    print('Captures :', ', '.join(B.get('ecrans') or []), '+ page-entiere.jpg, ordinateur.jpg,',
          ', '.join(p.get('capture', '') for p in B.get('produits_pages') or []))
    print('Images :', ', '.join(i['fichier'] for i in B.get('images') or []), '| logo :', B.get('logo_detoure') or B.get('logo_local') or B.get('logo_capture'), '| vidéos :', len(B.get('videos_locales') or []))
    print('Tout est dans', S)


if __name__ == '__main__': main()
