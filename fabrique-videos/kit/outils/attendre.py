#!/usr/bin/env python3
"""Attend que l'utilisateur clique sur la page, puis affiche ses demandes en attente et s'arrête.

  python3 outils/attendre.py [secondes_max]     (par défaut 540 secondes)
Claude le lance en boucle pendant une séance de travail : dès qu'il rend la main, Claude traite la demande.
Il surveille tous les comptes : chaque demande affichée porte son compte (champ « compte »).
"""
import json, sys, time, pathlib
D = pathlib.Path(__file__).resolve().parent.parent / 'donnees'
fin = time.time() + float(sys.argv[1] if len(sys.argv) > 1 else 540)
while time.time() < fin:
    att = []
    try: liste = json.loads((D / 'comptes.json').read_text()).get('comptes', [])
    except Exception: liste = []
    for c in liste:
        try: e = json.loads((D / 'comptes' / c['id'] / 'etat.json').read_text())
        except Exception: continue
        att += [{**d, 'compte': d.get('compte') or c['id'], 'nom_du_compte': c.get('nom')} for d in e.get('demandes', []) if d.get('statut') == 'en_attente']
    if att: print(json.dumps(sorted(att, key=lambda d: d.get('quand', '')), ensure_ascii=False, indent=1)); sys.exit(0)
    time.sleep(1.5)
print('Aucune demande pour le moment.')
