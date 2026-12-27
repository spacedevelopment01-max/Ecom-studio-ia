#!/usr/bin/env python3
"""Autocollants : des vrais logos et des images détourées, propres, pour les styles à carte (gratuit, sur l'ordinateur).

  python3 outils/autocollant.py logo "<marque>" <dossier_video> --id <id> [--wiki fr:Article] [--fichier logo.png|svg]
  python3 outils/autocollant.py photo <fichier ou adresse> <dossier_video> --id <id> [--credit "Auteur, licence"]
                                      [--cadre gauche,haut,droite,bas] [--bas-net]
  python3 outils/autocollant.py planche <dossier_video>

« logo » : le VRAI logo de la marque, cherché d'abord en dessin vectoriel (banque de logos), puis dans l'article Wikipédia de
la marque (--wiki langue:Article, sinon l'article anglais au nom de la marque) ; --fichier : un logo déjà trouvé. Le fond blanc
relié au bord est retiré (jamais le blanc à l'intérieur du logo).
« photo » : un animal, un bâtiment, un objet, une personne d'une gravure ancienne… pris sur une photo libre de droits (Wikimédia,
Pixabay) et détouré sur l'ordinateur (modèle BiRefNet, téléchargé une fois, environ 220 Mo).
**Un bâtiment dont le bas est caché** (arbres, voitures, clôture, foule devant lui) : jamais détouré le long de ce qui le
cache (le bas serait en dents de scie). `--bas-net` coupe le bas d'un trait droit, juste au-dessus de ce qui le cache, et
garde tout le bâtiment au-dessus ; `--cadre` (en pixels de la photo, ou en fractions de 0 à 1) ne garde que cette partie de la
photo avant le détourage (ex. retirer les arbres du bas, un autre bâtiment sur le côté). Ex. :
`--cadre 0.17,0.25,0.76,0.61 --bas-net`.
Une photo sous licence CC BY ou CC BY-SA demande son --credit (auteur et licence, écrits sur sa page Wikimédia) : il
va dans la fiche et dans la description de la publication. Chacun devient un autocollant (contour blanc, petite ombre) : <dossier>/medias/logos/<id>.png, et sa fiche va dans
<dossier>/autocollants.json (source, licence à citer si besoin).

**Le tri** : chaque autocollant est refusé (code 3, rien n'est écrit) s'il est trop petit, flou, coupé par le bord de la
photo, en miettes (détourage raté), ou s'il garde son fond. Un autocollant refusé se cherche ailleurs (une autre photo, un
autre fichier), il ne se met jamais quand même. « planche » montre tous les autocollants de la vidéo sur une image
(<dossier>/autocollants.jpg) : **regarde-la** avant le montage, et refais ceux qui ne sont pas nets.
"""
try: import aide   # « --help » : le mode d’emploi, tout de suite
except ImportError: pass   # sans lui, il ne manque que le mode d’emploi
import base64, io, json, re, sys, os, pathlib, unicodedata, urllib.parse, urllib.request
import numpy as np
from PIL import Image, ImageFilter, ImageDraw
RACINE = pathlib.Path(__file__).resolve().parent.parent
sys.path.insert(0, str(RACINE / 'outils'))
ENTETES = {'User-Agent': 'Clap/3.17 (https://clapshorts.fr; contact@clapshorts.fr) autocollants'}   # Wikimédia refuse une signature sans contact
MODELE = RACINE / 'donnees' / 'modeles' / 'detourage.onnx'
MODELE_URL = 'https://github.com/danielgatis/rembg/releases/download/v0.0.0/BiRefNet-general-bb_swin_v1_tiny-epoch_232.onnx'
TAILLE = 700          # plus grand côté de l'autocollant (pixels, avant le contour)
CONTOUR = 14


class Refus(Exception):
    pass


def lire(url, timeout=40):
    req = urllib.request.Request(url, headers=ENTETES)
    with urllib.request.urlopen(req, timeout=timeout) as r:
        return r.read()


def lisse(s):
    s = unicodedata.normalize('NFD', s.lower()).encode('ascii', 'ignore').decode()
    return re.sub(r'[^a-z0-9]+', '-', s).strip('-')


# ---------- trouver le logo ----------

def svg_en_image(svg):
    """Un dessin vectoriel devient une image, sur fond blanc, avec le moteur vidéo de Clap (outils/apercu.py)."""
    import subprocess, tempfile
    d = pathlib.Path(tempfile.mkdtemp(prefix='clap-logo-', dir=RACINE / 'donnees'))
    b64 = base64.b64encode(svg).decode()
    (d / 'logo.tsx').write_text(
        "import React from 'react';\nimport {AbsoluteFill} from 'remotion';\n"
        "export const APERCU: React.FC = () => <AbsoluteFill style={{background: '#fff', alignItems: 'center', justifyContent: 'center'}}>"
        f"<img src=\"data:image/svg+xml;base64,{b64}\" style={{{{width: 1000, height: 1000, objectFit: 'contain'}}}} /></AbsoluteFill>;\n",
        encoding='utf-8')
    try:
        subprocess.run([sys.executable, str(RACINE / 'outils' / 'apercu.py'), str(d / 'logo.tsx'), str(d / 'logo.png')],
                       check=True, capture_output=True)
        return Image.open(d / 'logo.png').convert('RGBA')
    finally:
        for f in d.glob('*'): f.unlink()
        d.rmdir()


def banque_de_logos(marque):
    """La banque de logos vectoriels (worldvectorlogo) : le nom de la marque, puis ses variantes numérotées."""
    base = lisse(marque)
    for nom in [base, base + '-1', base + '-2', base + '-3']:
        try:
            svg = lire(f'https://cdn.worldvectorlogo.com/logos/{nom}.svg', 20)
        except Exception:
            continue
        if b'<svg' in svg[:3000]:
            yield f'banque de logos ({nom})', lambda svg=svg: svg_en_image(svg)


def wikipedia(marque, wiki):
    """Le fichier dont le nom contient « logo » dans l'article Wikipédia de la marque, rendu en image par Wikimédia."""
    langue, article = (wiki.split(':', 1) if wiki else ('en', marque))
    u = (f'https://{langue}.wikipedia.org/w/api.php?action=parse&format=json&prop=images&redirects=1&page='
         + urllib.parse.quote(article))
    try:
        images = json.loads(lire(u)).get('parse', {}).get('images', [])
    except Exception:
        return
    marque_l = lisse(marque).replace('-', '')
    def note(f):
        g = lisse(f).replace('-', '')
        return (marque_l[:5] in g) * 2 + ('logo' in g)
    # seulement un fichier qui porte le nom de la marque et le mot « logo » (jamais le logo de Wikimédia ou d'un autre projet)
    for f in sorted((f for f in images if note(f) == 3), key=len)[:2]:
        url = f'https://{langue}.wikipedia.org/wiki/Special:FilePath/{urllib.parse.quote(f)}?width=1000'
        yield f'Wikipédia ({f})', lambda url=url: Image.open(io.BytesIO(lire(url))).convert('RGBA')


# ---------- détourer ----------

def fond_blanc(im, seuil=232):
    """Retire le fond clair relié au bord de l'image (jamais le blanc à l'intérieur du dessin)."""
    a = np.array(im.convert('RGBA'))
    clair = (a[..., :3] > seuil).all(-1) & (a[..., 3] > 0)
    m = Image.fromarray(np.where(clair, 255, 0).astype(np.uint8)).copy()   # copie : une image faite d'un tableau ne se remplit pas
    h, w = clair.shape
    for x, y in [*((x, 0) for x in range(w)), *((x, h - 1) for x in range(w)), *((0, y) for y in range(h)), *((w - 1, y) for y in range(h))]:
        if m.getpixel((x, y)) == 255: ImageDraw.floodfill(m, (x, y), 128)
    a[..., 3] = np.where(np.asarray(m) == 128, 0, a[..., 3])
    return Image.fromarray(a)


def composantes(m):
    """Les pièces d'un masque (numérotées 1..n, 0 = vide), sans module en plus : propagation du plus petit numéro voisin."""
    lab = np.where(m, np.arange(1, m.size + 1).reshape(m.shape), 0)
    grand = m.size + 1
    while True:
        x = np.where(lab > 0, lab, grand)
        v = x.copy()
        v[1:] = np.minimum(v[1:], x[:-1]); v[:-1] = np.minimum(v[:-1], x[1:])
        v[:, 1:] = np.minimum(v[:, 1:], x[:, :-1]); v[:, :-1] = np.minimum(v[:, :-1], x[:, 1:])
        v = np.where(lab > 0, v, 0)
        if (v == lab).all(): break
        lab = v
    vals = np.unique(lab[lab > 0])
    out = np.where(lab > 0, np.searchsorted(vals, lab) + 1, 0)
    return out, len(vals)


MODELE_LEGER = RACINE / 'donnees' / 'modeles' / 'detourage-leger.onnx'   # ISNet (Apache 2.0) : un peu moins fin, 5 fois moins de mémoire
MODELE_LEGER_URL = 'https://github.com/danielgatis/rembg/releases/download/v0.0.0/isnet-general-use.onnx'


def peu_de_memoire():
    """3.34 : le grand modèle prend 7 Go de mémoire pour UNE photo : sur un ordinateur de 8 Go, tout se met à ramer et Clap ne répond
    plus. Sous 14 Go (ou si on ne sait pas), c'est le modèle léger (1,5 Go) qui découpe."""
    try:
        import systeme; g = systeme.memoire_go()
    except Exception: g = None
    return not g or g < 14


def modele(leger=False):
    f, url, mo = (MODELE_LEGER, MODELE_LEGER_URL, 180) if leger else (MODELE, MODELE_URL, 220)
    if not f.exists():
        f.parent.mkdir(parents=True, exist_ok=True)
        print(f'Je télécharge le modèle de détourage (une seule fois, environ {mo} Mo)…', flush=True)
        tmp = f.with_suffix('.part')
        with urllib.request.urlopen(urllib.request.Request(url, headers=ENTETES), timeout=60 if leger else 600) as r, open(tmp, 'wb') as o:
            attendu = int(r.headers.get('Content-Length') or 0)
            while True:
                b = r.read(1 << 20)
                if not b: break
                o.write(b)
        if attendu and tmp.stat().st_size != attendu: tmp.unlink(); raise OSError('le modèle de détourage est arrivé incomplet')
        tmp.replace(f)
    import onnxruntime as ort
    o = ort.SessionOptions(); o.enable_cpu_mem_arena = False; o.enable_mem_pattern = False   # la mémoire est rendue après chaque photo
    return ort.InferenceSession(str(f), o, providers=['CPUExecutionProvider'])


_ouverts = {}
def masque(im, leger=None):
    """où est le sujet d'une image : 0 (le fond) à 1 (le sujet), à la taille de l'image"""
    leger = peu_de_memoire() if leger is None else leger
    s = _ouverts.get(leger) or _ouverts.setdefault(leger, modele(leger))
    rgb = im.convert('RGB')
    x = np.asarray(rgb.resize((1024, 1024), Image.LANCZOS)).astype(np.float32) / 255.0
    x = x - 0.5 if leger else (x - np.array([0.485, 0.456, 0.406], np.float32)) / np.array([0.229, 0.224, 0.225], np.float32)
    p = s.run(None, {s.get_inputs()[0].name: x.transpose(2, 0, 1)[None].astype(np.float32)})[0][0, 0]
    if not leger: p = 1 / (1 + np.exp(-p))
    p = (p - p.min()) / max(p.max() - p.min(), 1e-6)
    return np.asarray(Image.fromarray((p * 255).astype(np.uint8)).resize(rgb.size, Image.LANCZOS)).astype(np.float32) / 255


def detourer(im, leger=None):
    """L'image avec la transparence autour du sujet."""
    m = Image.fromarray((masque(im, leger) * 255).round().astype(np.uint8))
    m = m.point(lambda v: 0 if v < 60 else (255 if v > 200 else int((v - 60) * 255 / 140)))
    out = im.convert('RGB').convert('RGBA'); out.putalpha(m)
    return out


# ---------- le tri ----------

def bas_net(im):
    """Coupe le bas d'un trait droit : sous le contour du haut, tout est gardé jusqu'à une ligne choisie au-dessus de ce
    qui cache le pied du sujet (arbres, voitures). Rend l'image coupée à cette ligne."""
    a = np.array(im)
    fort = a[..., 3] > 160
    h, w = fort.shape
    cols = np.nonzero(fort.any(axis=0))[0]
    if len(cols) < 10: raise Refus('rien de net à garder (fond seul ou image vide)')
    haut = np.full(w, -1)
    bas = np.full(w, -1)
    for x in cols:
        ys = np.nonzero(fort[:, x])[0]
        haut[x], bas[x] = ys[0], ys[-1]
    x0, x1 = cols[0], cols[-1]
    m = max(1, int((x1 - x0) * 0.1))
    milieu = [x for x in range(x0 + m, x1 - m + 1) if bas[x] >= 0]
    if not milieu: raise Refus('rien de net à garder (fond seul ou image vide)')
    # la ligne : là où 80 % des colonnes du milieu descendent encore (le pied caché est sous cette ligne)
    ligne = int(np.percentile(bas[milieu], 20))
    if ligne - np.median(haut[milieu]) < 0.15 * h: raise Refus('le trait du bas couperait presque tout le sujet : prends une autre photo')
    al = a[..., 3].astype(np.int32)
    for x in cols:
        if 0 <= haut[x] < ligne: al[haut[x] + 3:ligne + 1, x] = 255
    al[ligne + 1:, :] = 0
    a[..., 3] = al.clip(0, 255).astype(np.uint8)
    out = Image.fromarray(a)
    return out.crop((0, 0, w, ligne + 1))


def cadre(im, c):
    v = [float(x) for x in c.split(',')]
    if len(v) != 4: raise SystemExit('--cadre : gauche,haut,droite,bas')
    if all(0 <= x <= 1 for x in v): v = [v[0] * im.width, v[1] * im.height, v[2] * im.width, v[3] * im.height]
    g, h, d, b = (round(x) for x in v)
    if not (0 <= g < d <= im.width and 0 <= h < b <= im.height): raise SystemExit('--cadre : en dehors de la photo')
    return im.crop((g, h, d, b))


def nettoyer(im, photo, coupe_bas=False):
    """Garde le sujet (la plus grande pièce et les pièces assez grandes) ; refuse un détourage en miettes ou coupé."""
    a = np.array(im)
    plein = a[..., 3] > 40
    if plein.sum() < 500: raise Refus('rien de net à garder (fond seul ou image vide)')
    h, w = plein.shape
    r = min(1.0, 260 / max(h, w))
    petit = np.asarray(Image.fromarray(plein.astype(np.uint8) * 255).resize((max(1, round(w * r)), max(1, round(h * r))), Image.BOX)) > 20
    petit = np.asarray(Image.fromarray(petit.astype(np.uint8) * 255).filter(ImageFilter.MaxFilter(3))) > 0
    lab, n = composantes(petit)
    tailles = np.bincount(lab.ravel(), minlength=n + 1)[1:].astype(float)
    garde = [i + 1 for i, t in enumerate(tailles) if t >= 0.03 * tailles.max()]
    part = tailles[[g - 1 for g in garde]].sum() / tailles.sum()
    if photo and part < 0.93: raise Refus('détourage en miettes : des morceaux de fond restent autour du sujet')
    if photo and len(garde) > 4: raise Refus('détourage en plusieurs morceaux : le sujet n’est pas net')
    garde_m = np.asarray(Image.fromarray(np.isin(lab, garde).astype(np.uint8) * 255).resize((w, h), Image.NEAREST)) > 0
    a[..., 3] = np.where(garde_m, a[..., 3], 0)
    if photo:
        bords = [(plein[0], w, 0.12), (plein[:, 0], h, 0.25 if coupe_bas else 0.12), (plein[:, -1], h, 0.25 if coupe_bas else 0.12)]
        if not coupe_bas: bords.append((plein[-1], w, 0.12))
        for bord, long, part_max in bords:
            if bord.sum() > part_max * long: raise Refus('sujet coupé par le bord de la photo')
        if plein.mean() > 0.9: raise Refus('le fond n’a pas été retiré')
    out = Image.fromarray(a)
    return out.crop(out.getbbox())


def net(im):
    """Refuse une image floue ou trop petite (mesuré sur le sujet seul)."""
    if max(im.size) < 260: raise Refus(f'trop petite ({im.width} × {im.height} pixels) : il en faut une plus grande')
    g = np.asarray(im.convert('L').resize((min(im.width, 600), round(im.height * min(im.width, 600) / im.width)))).astype(np.float32)
    al = np.asarray(im.split()[3].resize((g.shape[1], g.shape[0]))) > 128
    lap = np.abs(g[1:-1, 1:-1] * 4 - g[:-2, 1:-1] - g[2:, 1:-1] - g[1:-1, :-2] - g[1:-1, 2:])
    zone = (np.asarray(Image.fromarray(al.astype(np.uint8) * 255).filter(ImageFilter.MinFilter(9))) > 0)[1:-1, 1:-1]
    if zone.sum() > 400 and float(lap[zone].var()) < 25: raise Refus('image floue')


def autocollant(im):
    r = TAILLE / max(im.size)
    im = im.resize((max(1, round(im.width * r)), max(1, round(im.height * r))), Image.LANCZOS)
    p = CONTOUR * 2 + 20
    t = Image.new('RGBA', (im.width + 2 * p, im.height + 2 * p), (0, 0, 0, 0)); t.alpha_composite(im, (p, p))
    a = t.split()[3].point(lambda v: 255 if v > 40 else 0)
    gros = a.filter(ImageFilter.MaxFilter(CONTOUR * 2 + 1)).filter(ImageFilter.GaussianBlur(1.2))
    ombre = gros.filter(ImageFilter.GaussianBlur(9)).point(lambda v: int(v * 0.45))
    out = Image.new('RGBA', t.size, (0, 0, 0, 0))
    sh = Image.new('RGBA', t.size, (0, 0, 0, 255)); sh.putalpha(ombre); out.alpha_composite(sh, (0, 8))
    wh = Image.new('RGBA', t.size, (255, 255, 255, 255)); wh.putalpha(gros); out.alpha_composite(wh)
    out.alpha_composite(t)
    return out.crop(out.getbbox())


def ranger(dossier, ident, img, fiche):
    if not re.fullmatch(r'[a-z0-9_-]+', ident): raise SystemExit('--id : lettres minuscules, chiffres, - et _ seulement')
    d = dossier / 'medias' / 'logos'; d.mkdir(parents=True, exist_ok=True)
    autocollant(img).save(d / f'{ident}.png', optimize=True)
    f = dossier / 'autocollants.json'
    toutes = json.loads(f.read_text(encoding='utf-8')) if f.exists() else {}
    toutes[ident] = fiche
    f.write_text(json.dumps(toutes, ensure_ascii=False, indent=1), encoding='utf-8')
    print(f'Autocollant prêt : medias/logos/{ident}.png ({fiche["source"]})')


def preparer_logo(im):
    a = np.array(im)
    if a[..., 3].min() == 255: im = fond_blanc(im)
    im = nettoyer(im, photo=False)
    if max(im.size) < 260: raise Refus(f'logo trop petit ({im.width} × {im.height} pixels)')
    return im


def cmd_logo(marque, dossier, ident, wiki, fichier):
    if fichier:
        p = pathlib.Path(fichier)
        im = svg_en_image(p.read_bytes()) if p.suffix.lower() == '.svg' else Image.open(p).convert('RGBA')
        ranger(dossier, ident, preparer_logo(im), {'type': 'logo', 'marque': marque, 'source': str(p.name)})
        return
    raisons = []
    for source, charger in [*banque_de_logos(marque), *wikipedia(marque, wiki)]:
        try:
            ranger(dossier, ident, preparer_logo(charger()), {'type': 'logo', 'marque': marque, 'source': source})
            return
        except Refus as e:
            raisons.append(f'{source} : {e}')
        except Exception as e:
            raisons.append(f'{source} : {e.__class__.__name__}')
    print(f'Aucun logo propre trouvé pour « {marque} ».', *raisons, sep='\n  ')
    print('Essaie --wiki <langue>:<Article exact> (ex. fr:Carambar), ou --fichier avec un logo trouvé ailleurs. Jamais une photo à la place.')
    sys.exit(3)


def cmd_photo(src, dossier, ident, credit=None, cadre_=None, coupe_bas=False):
    b = lire(src) if re.match(r'https?://', src) else pathlib.Path(src).read_bytes()
    im = Image.open(io.BytesIO(b)).convert('RGBA')
    if cadre_: im = cadre(im, cadre_)
    if min(im.size) < 500:
        print(f'Refusé : photo trop petite ({im.width} × {im.height} pixels) ; il en faut une d’au moins 500 pixels.'); sys.exit(3)
    im.thumbnail((2000, 2000), Image.LANCZOS)
    try:
        d = detourer(im)
        if coupe_bas: d = bas_net(d)
        d = nettoyer(d, photo=True, coupe_bas=coupe_bas)
        net(d)
    except Refus as e:
        print(f'Refusé : {e}. Prends une autre photo (sujet entier, bien séparé du fond).'); sys.exit(3)
    ranger(dossier, ident, d, {'type': 'photo', 'source': src, **({'credit': credit} if credit else {}),
                               **({'cadre': cadre_} if cadre_ else {}), **({'bas_net': True} if coupe_bas else {})})


def cmd_planche(dossier):
    fs = sorted((dossier / 'medias' / 'logos').glob('*.png'))
    if not fs: print('Aucun autocollant.'); return
    W, C = 5, 260
    pl = Image.new('RGB', (W * C, ((len(fs) + W - 1) // W) * (C + 22)), (34, 62, 104)); d = ImageDraw.Draw(pl)
    for i, f in enumerate(fs):
        im = Image.open(f); im.thumbnail((C - 16, C - 16))
        x, y = (i % W) * C, (i // W) * (C + 22)
        pl.paste(im, (x + (C - im.width) // 2, y + (C - im.height) // 2), im); d.text((x + 6, y + C + 4), f.stem, fill=(255, 255, 255))
    pl.save(dossier / 'autocollants.jpg', quality=88)
    print('Planche :', dossier / 'autocollants.jpg')


def main():
    a = sys.argv[1:]
    def opt(n):
        return a[a.index(n) + 1] if n in a else None
    if len(a) < 2 or a[0] not in ('logo', 'photo', 'planche'): print(__doc__); sys.exit(1)
    if a[0] == 'planche': return cmd_planche(pathlib.Path(a[1]))
    if len(a) < 3 or not opt('--id'): print(__doc__); sys.exit(1)
    if a[0] == 'logo': cmd_logo(a[1], pathlib.Path(a[2]), opt('--id'), opt('--wiki'), opt('--fichier'))
    else: cmd_photo(a[1], pathlib.Path(a[2]), opt('--id'), opt('--credit'), opt('--cadre'), '--bas-net' in a)


if __name__ == '__main__':
    main()
