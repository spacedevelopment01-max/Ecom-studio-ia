#!/usr/bin/env python3
"""Attend que l'utilisateur clique sur la page, puis affiche ses demandes en attente et s'arrête.

  python3 outils/attendre.py [secondes_max]     (par défaut 540 secondes)
Claude le lance en boucle pendant une séance de travail : dès qu'il rend la main, Claude traite la demande.
Il surveille tous les comptes : chaque demande affichée porte son compte (champ « compte »).
Pilote (interrupteur allumé, Clap Pilote) : pour un compte où il est allumé, il prépare chaque jour, à partir de l'heure choisie,
les vidéos du lendemain du programme, une à la fois (une demande « nouvelle_video » par vidéo prévue, voir outils/pilote.py).
"""
import datetime, json, os, sys, time, pathlib, random, string
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from systeme import lire_texte, verrou
D = pathlib.Path(__file__).resolve().parent.parent / 'donnees'

# Le pilote automatique fait partie de Clap Pilote (outils/pilote.py, absent du paquet Clap Créateur).
def offre_pilote():
    if '--pilote' in sys.argv: return True
    R = D.parent
    if not (R / 'app' / 'licence-config.json').exists(): return True   # la copie du vendeur : tout est ouvert
    try: L = json.loads(lire_texte(D / 'licence.json')); return L.get('offre') == 'pilote' and not L.get('revoquee')
    except Exception: return False
try:
    from pilote import pilote
    if not offre_pilote(): pilote = None
except ImportError: pilote = None

fin = time.time() + float(next((x for x in sys.argv[1:] if not x.startswith('--')), 540))
while True:
    att = []
    try: liste = json.loads(lire_texte(D / 'comptes.json')).get('comptes', [])
    except Exception: liste = []
    for c in liste:
        f = D / 'comptes' / c['id'] / 'etat.json'
        with verrou(f):
            try: e = json.loads(lire_texte(f))
            except Exception: continue
            if pilote and pilote(c, e):
                tmp = f.with_suffix('.tmp'); tmp.write_text(json.dumps(e, ensure_ascii=False, indent=1), encoding='utf-8'); os.replace(tmp, f)
        att += [{**d, 'compte': d.get('compte') or c['id'], 'nom_du_compte': c.get('nom')} for d in e.get('demandes', []) if d.get('statut') == 'en_attente']
    if att: print(json.dumps(sorted(att, key=lambda d: d.get('quand', '')), ensure_ascii=False, indent=1)); sys.exit(0)
    if time.time() >= fin: break
    time.sleep(1.5)
print('Aucune demande pour le moment.')
