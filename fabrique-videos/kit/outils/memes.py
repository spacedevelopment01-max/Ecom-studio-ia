#!/usr/bin/env python3
"""Les mèmes connus pour la version décalée de « Devine l'image en pixels » (3.18) : l'image d'origine du mème, prise sur sa
page de Know Your Meme (le site de référence des mèmes), gratuitement et sans clé. Seulement pour une chaîne au ton
« piquant » ou « très décalé » (le contrôleur bloque un mème sur une chaîne « tout public »).

  python3 outils/memes.py --liste [--compte <compte>] [--ton piquant|decale]
        -> les mèmes prêts (JSON) : id, nom, ce qu'on voit, centre du cadrage, vulgaire ; « deja » = déjà sorti sur cette chaîne
  python3 outils/memes.py <dossier_video> --meme <id>
        -> télécharge l'image du mème dans <dossier>/medias/meme-<id>.jpg (et medias/meme.json : sa page, la date)
  python3 outils/memes.py <dossier_video> --page https://knowyourmeme.com/memes/<nom>
        -> un mème qui n'est pas dans la liste (trouvé par une recherche) : même chose, à regarder avant de s'en servir

Puis : python3 outils/physique/pixels.py <dossier> --image <ce fichier> --meme <id> --chute "…" --centre x,y …
Règles (recettes/styles/pixels.md, « La version décalée ») : jamais une vraie personne reconnaissable (même une main ou un
bras qui dépasse se recadre), jamais un personnage de dessin animé ou de jeu vidéo, un geste vulgaire seulement sur une chaîne
« très décalé », jamais deux fois le même mème sur une chaîne. Regarde toujours l'image avant de t'en servir.
"""
try: import aide   # « --help » : le mode d’emploi, tout de suite
except ImportError: pass   # sans lui, il ne manque que le mode d’emploi
import json, pathlib, re, sys, time, urllib.request
RACINE = pathlib.Path(__file__).resolve().parent.parent
sys.path.insert(0, str(RACINE / 'outils'))
import comptes

PAGE = 'https://knowyourmeme.com/memes/'
ENTETES = {'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Clap/3.18'}
# les mèmes d'animaux les plus connus, regardés un par un : un seul animal, ni personne, ni personnage dessiné.
# centre = le point du sujet dans l'image d'origine (de 0 à 1), pour le recadrage carré de pixels.py
CATALOGUE = [
    {'id': 'grumpy-cat', 'nom': 'Grumpy Cat, le chat grincheux', 'on_voit': 'un chat à la tête furieuse', 'centre': '0.5,0.5'},
    {'id': 'doge', 'nom': 'Doge, le shiba qui regarde de côté', 'on_voit': 'un shiba au regard en coin', 'centre': '0.5,0.5'},
    {'id': 'cheems', 'nom': 'Cheems, le petit shiba', 'on_voit': 'une tête de shiba un peu bête', 'centre': '0.5,0.45'},
    {'id': 'swole-doge-vs-cheems', 'nom': 'Le shiba musclé contre Cheems', 'on_voit': 'un shiba bodybuildé', 'centre': '0.33,0.5'},
    {'id': 'crying-cat', 'nom': 'Le chat qui pleure', 'on_voit': 'un chat blanc aux yeux pleins de larmes', 'centre': '0.5,0.5'},
    {'id': 'polite-cat', 'nom': 'Le chat poli', 'on_voit': 'un chat qui sourit bouche fermée', 'centre': '0.5,0.5'},
    {'id': 'pop-cat', 'nom': 'Pop Cat, le chat qui ouvre la bouche', 'on_voit': 'un chat qui ouvre grand la bouche', 'centre': '0.75,0.5'},
    {'id': 'huh-cat', 'nom': 'Le chat « Huh ? »', 'on_voit': 'un chat blanc qui ne comprend rien', 'centre': '0.5,0.4'},
    {'id': 'sad-hamster', 'nom': 'Le hamster triste', 'on_voit': 'un hamster aux grands yeux tristes', 'centre': '0.5,0.5'},
    {'id': 'smudge-the-cat', 'nom': 'Le chat à table (Smudge)', 'on_voit': 'un chat blanc indigné devant une assiette', 'centre': '0.75,0.5'},
    {'id': 'lil-bub', 'nom': 'Lil Bub', 'on_voit': 'une chatte aux yeux ronds, la langue dehors', 'centre': '0.5,0.5'},
    {'id': 'loading-cat', 'nom': 'Le chat qui charge', 'on_voit': 'un chat figé, le front qui « charge »', 'centre': '0.5,0.5'},
    {'id': 'serious-cat', 'nom': 'Le chat sérieux', 'on_voit': 'un chat blanc qui juge', 'centre': '0.5,0.5'},
    {'id': 'side-eye-dog', 'nom': 'Le chien qui regarde de travers', 'on_voit': 'un chien au regard méfiant', 'centre': '0.5,0.5'},
    {'id': 'staring-cat-gusic', 'nom': 'Le chat qui fixe (Gusic)', 'on_voit': 'un chat roux, tout près, qui fixe', 'centre': '0.5,0.5'},
]


def chaine_deja(compte):
    """les mèmes déjà sortis sur cette chaîne (physique.json de ses vidéos)"""
    if not compte: return set()
    v = comptes.dossier(compte) / 'videos'
    deja = set()
    for f in v.glob('*/physique.json') if v.exists() else []:
        try: m = json.loads(f.read_text(encoding='utf-8')).get('meme')
        except Exception: m = None
        if m: deja.add(m)
    return deja


def lire(url, binaire=False):
    for essai in range(3):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers=ENTETES), timeout=30) as r:
                b = r.read()
                return b if binaire else b.decode('utf-8', 'ignore')
        except Exception as x:
            if essai == 2: raise
            time.sleep(2 * (essai + 1))


def image_de(page):
    """l'image principale d'une page de mème (celle que tout le monde connaît)"""
    h = lire(page)
    m = re.search(r"""og:image['"]\s+content=['"]([^'"]+)['"]""", h)
    if not m or 'kym-cdn.com' not in m.group(1): sys.exit(f'Pas d’image de mème sur cette page : {page}')
    return m.group(1)


def prendre(D, ident, page):
    D = pathlib.Path(D); (D / 'medias').mkdir(parents=True, exist_ok=True)
    src = image_de(page)
    b = lire(src, binaire=True)
    from PIL import Image
    import io
    im = Image.open(io.BytesIO(b)).convert('RGB')
    if min(im.size) < 360: sys.exit(f'L’image de ce mème est trop petite ({im.size[0]} × {im.size[1]}) : prends-en un autre.')
    f = D / 'medias' / f'meme-{ident}.jpg'
    im.save(f, quality=94)
    (D / 'medias' / 'meme.json').write_text(json.dumps({'meme': ident, 'page': page, 'image': src, 'taille': im.size,
                                                       'date': time.strftime('%Y-%m-%d')}, ensure_ascii=False, indent=1), encoding='utf-8')
    print(f'medias/meme-{ident}.jpg ({im.size[0]} × {im.size[1]}) : regarde-la avant de t’en servir.')
    return f


def main():
    a = sys.argv[1:]
    def opt(n):
        return a[a.index(n) + 1] if n in a and a.index(n) + 1 < len(a) else None
    if '--liste' in a:
        deja = chaine_deja(opt('--compte'))
        print(json.dumps([dict(x, deja=x['id'] in deja) for x in CATALOGUE], ensure_ascii=False, indent=1))
        return
    if not a or a[0].startswith('--'): print(__doc__); sys.exit(1)
    D = a[0]
    if opt('--meme'):
        ident = opt('--meme')
        if not any(x['id'] == ident for x in CATALOGUE) and not opt('--page'):
            sys.exit(f'« {ident} » n’est pas dans la liste (--liste) ; pour un autre mème, donne sa page avec --page.')
        prendre(D, ident, opt('--page') or PAGE + ident)
    elif opt('--page'):
        page = opt('--page')
        if not page.startswith(PAGE): sys.exit('Seulement une page de mème de Know Your Meme : ' + PAGE + '<nom>')
        prendre(D, page.rstrip('/').rsplit('/', 1)[-1], page)
    else:
        print(__doc__); sys.exit(1)


if __name__ == '__main__': main()
