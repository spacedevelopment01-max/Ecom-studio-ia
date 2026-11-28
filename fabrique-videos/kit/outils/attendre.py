#!/usr/bin/env python3
"""Attend que l'utilisateur clique sur la page, puis affiche ses demandes en attente et s'arrête.

  python3 outils/attendre.py [secondes_max]     (par défaut 540 secondes)
Claude le lance en boucle pendant une séance de travail : dès qu'il rend la main, Claude traite la demande.
"""
import json, sys, time, pathlib
F = pathlib.Path(__file__).resolve().parent.parent / 'donnees' / 'etat.json'
fin = time.time() + float(sys.argv[1] if len(sys.argv) > 1 else 540)
while time.time() < fin:
    try:
        e = json.loads(F.read_text())
        att = [d for d in e.get('demandes', []) if d.get('statut') == 'en_attente']
        if att: print(json.dumps(att, ensure_ascii=False, indent=1)); sys.exit(0)
    except Exception: pass
    time.sleep(1.5)
print('Aucune demande pour le moment.')
