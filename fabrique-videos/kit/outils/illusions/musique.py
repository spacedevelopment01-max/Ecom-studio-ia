#!/usr/bin/env python3
"""Clap, style « illusion » (illusions d’optique) : la musique, calculée par l'ordinateur (rien de téléchargé, rien à payer).

Quatre styles, tous doux, sans aucun bruit de pas (règle permanente) :
  nappe     accords tenus qui se fondent, notes longues par-dessus, quelques clochettes
  cloches   une cloche ronde à chaque phrase du défi, nappe par phrase, clochettes légères sur une grille
  boite     boîte à musique : un motif d'arpèges, doux et aigu, sur une nappe basse
  carillon  grandes cloches graves et lentes, notes longues, nappe sombre
Chaque phrase du défi reçoit une note d'accent posée pile à son apparition (`accents`).
"""
import math, pathlib, sys
import numpy as np
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import son

STYLES = ['nappe', 'cloches', 'boite', 'carillon']
SUITES = [   # suites d'accords (demi-tons au-dessus de la tonique), toutes douces
    [[0, 7, 12, 16], [-3, 4, 12, 16], [-7, 0, 9, 16], [-5, 2, 9, 14]],
    [[0, 4, 7, 11], [5, 9, 12, 16], [-3, 4, 7, 12], [7, 11, 14, 18]],
    [[0, 7, 14, 15], [-4, 3, 12, 15], [-7, 0, 8, 12], [-2, 5, 10, 14]],
    [[0, 4, 9, 14], [-5, 2, 7, 11], [-3, 0, 7, 12], [2, 5, 9, 14]],
    [[0, 7, 11, 16], [-1, 7, 11, 14], [-3, 4, 9, 12], [-7, 0, 5, 12]],
]


def note_longue(f, d, rng, montee=1.4, descente=2.2):
    """Une note tenue, douce et ronde (comme une flûte lointaine) : sinus + un peu d'harmonique 2, vibrato qui arrive tard."""
    t = np.arange(int(d * son.SR)) / son.SR
    vib = 1 + 0.003 * np.minimum(1, t / 2.5) * np.sin(2 * np.pi * rng.uniform(4.2, 5.0) * t)
    ph = 2 * np.pi * np.cumsum(f * vib) / son.SR
    x = np.sin(ph) + 0.16 * np.sin(2 * ph + 0.7) + 0.04 * np.sin(3 * ph)
    env = np.minimum(1, t / montee) ** 1.5 * np.minimum(1, np.maximum(0, (d - t) / descente)) ** 1.5
    return x * env / 1.2


def tine(f, d=1.6):
    """Une lame de boîte à musique : attaque nette mais douce, harmonique 3 discrète, extinction moyenne."""
    t = np.arange(int(d * son.SR)) / son.SR
    x = np.sin(2 * np.pi * f * t) * np.exp(-t / 0.55) + 0.18 * np.sin(2 * np.pi * f * 3.0 * t + 0.4) * np.exp(-t / 0.12)
    n = int(0.002 * son.SR); x[:n] *= np.linspace(0, 1, n) ** 2
    return x / 1.2


def composer(style, duree, accents, graine, tonique='D4', suite=0, tempo=80, gamme='penta_majeure'):
    """-> son.Piste (réverbération comprise). accents : temps (s) des phrases du défi, une note posée pile dessus."""
    rng = np.random.default_rng(graine); P = son.Piste(duree); f0 = son.hz(tonique)
    A = SUITES[suite % len(SUITES)]; G = son.gamme(gamme, tonique, 3)
    bornes = sorted(set([0.0] + [a for a in accents if 0 < a < duree - 2]))
    if len(bornes) < 3: bornes = list(np.linspace(0, duree, 5)[:-1])
    # 1. la nappe : un accord par phrase (ou par quart de vidéo), qui se fond dans le suivant
    for i, t0 in enumerate(bornes):
        t1 = bornes[i + 1] if i + 1 < len(bornes) else duree; acc = A[i % len(A)]
        g = {'nappe': 0.30, 'cloches': 0.3, 'boite': 0.22, 'carillon': 0.26}[style]
        bas = 0.5 if style != 'carillon' else 0.25
        P.poser(max(0, t0 - 0.9), son.nappe([f0 * bas * 2 ** (d / 12) for d in acc], t1 - t0 + 3.0, 2.0, 2.4, rng), gain=g)
    # 2. la note d'accent de chaque phrase (pile à son apparition)
    for i, t0 in enumerate(a for a in accents if 0 < a < duree - 0.5):
        r = f0 * 2 ** (A[(i + 1) % len(A)][0] / 12)
        if style == 'carillon': P.poser(t0, son.cloche(r / 2, 4.5, 0.6), gain=0.32); P.poser(t0, son.cloche(r, 3.0, 0.4), gain=0.12, pan=0.25)
        elif style == 'boite': P.poser(t0, tine(r * 2, 2.2), gain=0.22)
        else: P.poser(t0, son.cloche(r, 3.2, 0.7), gain=0.28); P.poser(t0, son.cloche(r * 2, 2.4, 0.5), gain=0.12, pan=0.3)
    # 3. ce qui varie d'un style à l'autre
    if style == 'nappe':
        t = 1.0
        while t < duree - 2.5:
            d = float(rng.uniform(3.6, 5.0)); acc = A[int(np.searchsorted(bornes, t, 'right') - 1) % len(A)]
            P.poser(t, note_longue(f0 * 2 ** (int(rng.choice(acc)) / 12 + (1 if rng.random() < 0.4 else 0)), min(d, duree - t), rng), gain=0.075, pan=float(rng.uniform(-0.2, 0.2)))
            t += float(rng.uniform(2.6, 3.6))
        for t in np.arange(2.4, duree - 1.5, float(rng.uniform(2.8, 3.6))):
            P.poser(float(t), son.cloche(G[int(rng.integers(5, len(G)))], 3.0, 0.35), gain=0.09, pan=float(rng.uniform(-0.45, 0.45)))
    elif style == 'cloches':
        croche = 60 / tempo / 2; t = croche
        while t < duree - 1.5:
            if rng.random() < 0.28 and all(abs(t - a) > 0.25 for a in accents):
                P.poser(t, son.cloche(G[int(rng.integers(5, len(G)))], 1.8, 0.45), gain=float(rng.uniform(0.05, 0.1)), pan=float(rng.uniform(-0.6, 0.6)))
            t += croche
    elif style == 'boite':
        noire = 60 / tempo; motif = [0, 2, 1, 3, 2, 1] if rng.random() < 0.5 else [0, 1, 2, 3, 2, 1, 2, 0]; t = noire; k = 0
        while t < duree - 1.8:
            acc = A[int(np.searchsorted(bornes, t, 'right') - 1) % len(A)]
            if all(abs(t - a) > 0.15 for a in accents) and rng.random() < 0.9:
                d = acc[motif[k % len(motif)] % len(acc)]
                P.poser(t, tine(f0 * 2 * 2 ** (d / 12), 1.6), gain=float(rng.uniform(0.07, 0.1)), pan=float(0.25 * math.sin(k * 0.7)))
            t += noire / 2; k += 1
    elif style == 'carillon':
        t = 1.5
        while t < duree - 3:
            acc = A[int(np.searchsorted(bornes, t, 'right') - 1) % len(A)]
            P.poser(t, son.cloche(f0 / 2 * 2 ** (int(rng.choice(acc)) / 12), 5.0, 0.3), gain=0.12, pan=float(rng.uniform(-0.3, 0.3)))
            P.poser(t + 0.3, note_longue(f0 * 2 ** (int(rng.choice(acc)) / 12), min(4.5, duree - t), rng), gain=0.06)
            t += float(rng.uniform(3.8, 5.0))
    P.reverb(3.4 if style != 'boite' else 2.6, 0.36, sombre=3600)
    return P
