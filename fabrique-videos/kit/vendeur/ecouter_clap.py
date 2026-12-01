#!/usr/bin/env python3
"""Écoute toute la banque de bruitages avec un modèle qui relie un son à une phrase (LAION-CLAP, licence Apache 2.0 ; outil du
vendeur, jamais lancé chez le client) : l'empreinte de chaque son, rangée dans vendeur/bruitages-clap.npz.

  python3 vendeur/ecouter_clap.py

Ensuite : vendeur/situations.py relie chaque son aux situations qu'il illustre vraiment (moteur/public/bruitages/situations.json).
"""
import json, pathlib, subprocess, sys
import numpy as np, torch
from transformers import ClapModel, ClapProcessor

KIT = pathlib.Path(__file__).resolve().parent.parent
B = KIT / 'moteur' / 'public' / 'bruitages'
SORTIE = KIT / 'vendeur' / 'bruitages-clap.npz'
MODELE = 'laion/clap-htsat-unfused'
torch.set_num_threads(4)


def lire(f, sr=48000):
    p = subprocess.run(['ffmpeg', '-v', 'error', '-i', str(f), '-f', 'f32le', '-ac', '1', '-ar', str(sr), '-'], capture_output=True)
    y = np.frombuffer(p.stdout, dtype=np.float32).copy()
    return y[: sr * 10] / (np.abs(y).max() + 1e-9) * 0.9 if len(y) else y


def main():
    C = [x for x in json.loads((B / 'catalogue.json').read_text(encoding='utf-8')) if not x.get('retire')]
    fait = dict(np.load(SORTIE, allow_pickle=True)) if SORTIE.exists() else {}
    ids = list(fait.get('ids', [])); E = list(fait.get('emb', []))
    deja = set(ids)
    proc = ClapProcessor.from_pretrained(MODELE); m = ClapModel.from_pretrained(MODELE).eval()
    lot = []
    def vider():
        if not lot: return
        x = proc(audios=[y for _, y in lot], sampling_rate=48000, return_tensors='pt')
        with torch.no_grad(): e = m.get_audio_features(**x)
        e = torch.nn.functional.normalize(e, dim=-1).numpy().astype(np.float16)
        for (i, _), v in zip(lot, e): ids.append(i); E.append(v)
        lot.clear()
        np.savez(SORTIE, ids=np.array(ids), emb=np.array(E))
        print(len(ids), '/', len(C), flush=True)
    for x in C:
        if x['id'] in deja: continue
        y = lire(B.parent / x['fichier'])
        if len(y) < 4800: y = np.pad(y, (0, 4800 - len(y)))
        lot.append((x['id'], y))
        if len(lot) == 16: vider()
    vider(); print('fini', len(ids))


if __name__ == '__main__':
    main()
