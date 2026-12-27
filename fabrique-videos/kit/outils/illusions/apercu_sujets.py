#!/usr/bin/env python3
"""Clap, style « illusion » (illusions d’optique) : aperçus rapides en Python (sans le moteur vidéo), pour regarder les sujets.

    python3 outils/illusions/apercu_sujets.py planche <sortie.jpg> [sujet …]   # une vignette par sujet, avec son nom

En carton découpé quand le sujet s'y prête, sinon en fil. Comme dans la vidéo : aucune perspective, rien ne cache rien.
"""
import pathlib, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFont
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import sujets as SJ, familles as FA


def vignette(sujet, cote=300, t=0.45):
    """Le sujet, vu presque de profil."""
    famille = 'necker' if sujet == 'cube_filaire' else 'tourne' if 'c' not in SJ.info(sujet)['mat'] else 'silhouette'
    sc = FA.Scene(famille, sujet, {'matiere': FA.matieres_de(famille, sujet)[0], 'tour': 6.0, 'sens': 1, 'elevation': 8.0, 'vivant': False}); q = 3
    im = Image.new('RGB', (cote * q, cote * q), (244, 236, 220)); d = ImageDraw.Draw(im); sc.echelle, sc.cx, sc.cy = 1.0, 0.0, 0.0
    e = sc.ecran(t); lo, hi = e.min(0), e.max(0); s = 0.84 * cote * q / max(hi - lo); c = (lo + hi) / 2; sc.echelle = s; P, R, _, T = sc.points(); place = lambda X: (sc.ecran(t, X) / 1.0 - c * s + cote * q / 2)
    p = place(P)
    if len(T): [d.polygon([tuple(p[i]) for i in f], fill=(38, 52, 82), outline=(38, 52, 82)) for f in T]
    elif sc.solide: [d.line([tuple(p[a]), tuple(p[b])], fill=(178, 96, 44), width=5 * q) for a, b in sc.solide]
    else:
        i = 0
        for n, ferme in R: L = [tuple(x) for x in p[i:i + n]]; i += n; d.line(L + L[:1] if ferme else L, fill=(178, 96, 44), width=2 * q, joint='curve')
    return im.resize((cote, cote), Image.LANCZOS)


def planche(sortie, liste=None, cote=300, colonnes=8):
    liste = liste or list(SJ.SUJETS); lignes = (len(liste) + colonnes - 1) // colonnes; hb = 40
    G = Image.new('RGB', (colonnes * cote, lignes * (cote + hb)), (244, 236, 220)); d = ImageDraw.Draw(G)
    try: fnt = ImageFont.truetype(str(SJ.ICI.parents[1] / 'moteur' / 'public' / 'polices' / 'Baloo2-800.ttf'), 24)
    except OSError: fnt = ImageFont.load_default(size=22)
    for i, s in enumerate(liste):
        x, y = (i % colonnes) * cote, (i // colonnes) * (cote + hb); G.paste(vignette(s, cote), (x, y)); nom = SJ.info(s)['nom']; w = d.textlength(nom, font=fnt); d.text((x + (cote - w) / 2, y + cote - 4), nom, fill=(60, 44, 40), font=fnt)
    G.save(sortie, quality=88); return sortie


if __name__ == '__main__':
    if len(sys.argv) > 2 and sys.argv[1] == 'planche': print(planche(sys.argv[2], sys.argv[3:] or None))
    else: sys.exit(__doc__)
