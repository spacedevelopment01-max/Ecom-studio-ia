#!/usr/bin/env python3
"""Clap, style « illusion » (illusions d’optique) : aperçus rapides en Python (sans le moteur vidéo), pour regarder les sujets.

    python3 outils/illusions/apercu_sujets.py planche <sortie.jpg> [sujet …]   # une vignette par sujet, avec son nom

Le dessin imite celui du moteur : projection sans perspective, points tous pareils, additionnés (rien ne cache rien).
"""
import math, pathlib, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import sujets as SJ

COULEURS = [(235, 240, 255), (120, 180, 255), (255, 200, 90)]


def rot_y(a): c, s = math.cos(a), math.sin(a); return np.array([[c, 0, s], [0, 1, 0], [-s, 0, c]])
def rot_x(a): c, s = math.cos(a), math.sin(a); return np.array([[1, 0, 0], [0, c, -s], [0, s, c]])


def dessiner(xy, col, taille=(320, 320), couleurs=COULEURS, rayon=1.0):
    """Points (N×2, en pixels) -> image : chaque point ajoute un peu de lumière, puis un léger halo."""
    W, H = taille; img = np.zeros((H, W, 3))
    x = np.round(xy[:, 0]).astype(int); y = np.round(xy[:, 1]).astype(int); ok = (x >= 0) & (x < W) & (y >= 0) & (y < H)
    for k, c in enumerate(couleurs):
        s = ok & (col == k)
        np.add.at(img, (y[s], x[s]), np.array(c) / 255 * 0.55)
    im = Image.fromarray((np.clip(img, 0, 1) * 255).astype(np.uint8))
    halo = im.filter(ImageFilter.GaussianBlur(2.2 * rayon)); net = im.filter(ImageFilter.GaussianBlur(0.6 * rayon))
    a = np.clip(np.asarray(net, float) * 1.6 + np.asarray(halo, float) * 2.2, 0, 255)
    return Image.fromarray(a.astype(np.uint8))


def vignette(sujet, cote=320, lacet=None, elev=None, n=None):
    m = SJ.construire(sujet, n=n, graine=1); v = SJ.info(sujet)['vue']
    lacet = v[0] if lacet is None else lacet; elev = v[1] if elev is None else elev
    M = rot_x(math.radians(elev)) @ rot_y(math.radians(lacet))
    P = m.P - np.array([0, m.P[:, 1].max() / 2, 0]); Q = P @ M.T
    lo, hi = Q[:, :2].min(0), Q[:, :2].max(0); s = 0.84 * cote / max(hi - lo); c = (lo + hi) / 2
    xy = np.stack([cote / 2 + (Q[:, 0] - c[0]) * s, cote / 2 - (Q[:, 1] - c[1]) * s], 1)
    return dessiner(xy, m.col, (cote, cote))


def planche(sortie, liste=None, cote=300, colonnes=8):
    liste = liste or list(SJ.SUJETS)
    lignes = (len(liste) + colonnes - 1) // colonnes; hb = 40
    G = Image.new('RGB', (colonnes * cote, lignes * (cote + hb)), (12, 12, 16)); d = ImageDraw.Draw(G)
    try: fnt = ImageFont.truetype('DejaVuSans-Bold.ttf', 22)
    except OSError: fnt = ImageFont.load_default(size=22)
    for i, s in enumerate(liste):
        x, y = (i % colonnes) * cote, (i // colonnes) * (cote + hb)
        G.paste(vignette(s, cote), (x, y))
        nom = SJ.info(s)['nom']; w = d.textlength(nom, font=fnt)
        d.text((x + (cote - w) / 2, y + cote + 6), nom, fill=(255, 210, 63), font=fnt)
    G.save(sortie, quality=88); return sortie


if __name__ == '__main__':
    if sys.argv[1] == 'planche':
        print(planche(sys.argv[2], sys.argv[3:] or None))
