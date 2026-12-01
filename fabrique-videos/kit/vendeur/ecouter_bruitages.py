#!/usr/bin/env python3
"""Écoute toute la banque de bruitages (outil du vendeur, jamais lancé chez le client) : pour chaque son, ce qu'il est
vraiment (les 5 étiquettes AudioSet les plus probables, modèle PANNs Cnn14, licence MIT) et son volume ressenti.

  python3 vendeur/ecouter_bruitages.py moteur/public/bruitages <sortie.json>

Reprend là où il s'est arrêté (la sortie est relue). Ensuite : vendeur/trier_bruitages.py décide quels sons gardent leur
catégorie, lesquels changent de catégorie et lesquels sortent de la banque.
"""
import json, pathlib, subprocess, sys
import numpy as np

B = pathlib.Path(sys.argv[1]); SORTIE = pathlib.Path(sys.argv[2])
C = json.loads((B / 'catalogue.json').read_text(encoding='utf-8'))
fait = json.loads(SORTIE.read_text(encoding='utf-8')) if SORTIE.exists() else {}

import torch
from panns_inference import AudioTagging, labels as LAB
torch.set_num_threads(4)
at = AudioTagging(checkpoint_path='/root/panns_data/Cnn14_mAP=0.431.pth', device='cpu')


def lire(f, sr=32000):
    p = subprocess.run(['ffmpeg', '-v', 'error', '-i', str(f), '-f', 'f32le', '-ac', '1', '-ar', str(sr), '-'], capture_output=True)
    return np.frombuffer(p.stdout, dtype=np.float32).copy()


def niveau(y):
    """volume ressenti approché : moyenne quadratique (dB) des passages actifs (on ignore les silences), et la crête"""
    if not len(y): return None, None
    fen = 3200; k = len(y) // fen
    e = np.array([np.sqrt(np.mean(y[i * fen:(i + 1) * fen] ** 2)) for i in range(max(1, k))]) if k else np.array([np.sqrt(np.mean(y ** 2))])
    actif = e[e > max(1e-4, e.max() * 0.1)]
    db = 20 * np.log10(np.sqrt(np.mean(actif ** 2)) + 1e-9)
    return round(float(db), 1), round(float(20 * np.log10(np.abs(y).max() + 1e-9)), 1)


n = 0
for x in C:
    if x['id'] in fait: continue
    f = B.parent / x['fichier']
    y = lire(f)
    # un son très court se reconnaît mal noyé dans du silence : on le met au niveau, puis on le répète pour remplir 2 s
    y = y / (np.abs(y).max() + 1e-9) * 0.9
    if len(y) < 64000: y = np.tile(np.concatenate([y, np.zeros(1600, np.float32)]), int(np.ceil(64000 / (len(y) + 1600))))[:64000]
    with torch.no_grad():
        P, _ = at.inference(y[None, : 32000 * 10])
    P = P[0]; top = np.argsort(-P)[:5]
    moy, crete = niveau(lire(f))
    fait[x['id']] = {'etiquettes': [[LAB[int(k)], round(float(P[k]), 3)] for k in top], 'moyen': moy, 'crete': crete}
    n += 1
    if n % 50 == 0:
        SORTIE.write_text(json.dumps(fait, ensure_ascii=False), encoding='utf-8'); print(len(fait), '/', len(C), flush=True)
SORTIE.write_text(json.dumps(fait, ensure_ascii=False), encoding='utf-8'); print('fini', len(fait))
