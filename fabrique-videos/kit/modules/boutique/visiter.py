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
    (S / 'couleurs.json').write_text(json.dumps(couleurs, ensure_ascii=False, indent=1), encoding='utf-8')
    print(r.stdout.strip())
    print('Boutique :', B.get('site') or B.get('titre'), '|', B.get('adresse'))
    print('Titres :', ' / '.join((B.get('h1') or []) + (B.get('h2') or [])[:6]))
    print('Boutons :', ' / '.join(B.get('boutons') or []))
    print('Couleurs du site :', couleurs['site']['boutons'][:3], couleurs['site']['fonds'][:3])
    print('Couleurs à l’écran :', [x.get('couleur') for x in couleurs['ecran']])
    print('Polices :', B.get('polices'))
    print('Captures :', ', '.join(B.get('ecrans') or []), '+ page-entiere.jpg, ordinateur.jpg,',
          ', '.join(p.get('capture', '') for p in B.get('produits_pages') or []))
    print('Images :', ', '.join(i['fichier'] for i in B.get('images') or []), '| logo :', B.get('logo_local') or B.get('logo_capture'), '| vidéos :', len(B.get('videos_locales') or []))
    print('Tout est dans', S)


if __name__ == '__main__': main()
