#!/usr/bin/env python3
"""Affiche une recette de Clap (si l'outil « recette » de Claude ne répond pas) : demandée au serveur de Clap, qui l'ouvre en
mémoire. Rien n'est écrit sur le disque.

  python3 outils/recette.py recettes/ecriture.md      (ou : ecriture, styles/peur, modules/3d/consignes.md)
  python3 outils/recette.py                           -> la liste des recettes
Ne marche que lancé par Claude quand Clap le fait travailler (CLAP_JETON et CLAP_PORT viennent du serveur).
"""
import json, os, sys, urllib.error, urllib.parse, urllib.request
for f in (sys.stdout, sys.stderr):
    try: f.reconfigure(encoding='utf-8')
    except Exception: pass
jeton, port = os.environ.get('CLAP_JETON', ''), os.environ.get('CLAP_PORT', '4317')
if not jeton: sys.exit('Cet outil ne marche que quand Clap fait travailler Claude.')
nom = sys.argv[1] if len(sys.argv) > 1 else ''
url = f'http://127.0.0.1:{port}/api/recette' + ('?nom=' + urllib.parse.quote(nom) if nom else '')
try:
    # 3.29 : jamais par le proxy de l'ordinateur (réseau d'entreprise) : Clap est sur cet ordinateur, le proxy ne le voit pas
    with urllib.request.build_opener(urllib.request.ProxyHandler({})).open(urllib.request.Request(url, headers={'x-clap-jeton': jeton}), timeout=20) as r: corps, type_ = r.read().decode('utf-8'), r.headers.get('content-type', '')
except urllib.error.HTTPError as e: corps, type_ = e.read().decode('utf-8'), e.headers.get('content-type', '')
except Exception as e: sys.exit(f'Le serveur de Clap ne répond pas : {e}')
if type_.startswith('application/json'):
    j = json.loads(corps)
    if j.get('erreur'): print(j['erreur'])
    if j.get('noms'): print('Recettes disponibles :\n' + '\n'.join(j['noms']))
    sys.exit(1 if j.get('erreur') else 0)
print(corps)
