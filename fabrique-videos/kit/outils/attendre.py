#!/usr/bin/env python3
"""Attend que l'utilisateur clique sur la page, puis affiche ses demandes en attente et s'arrête.

  python3 outils/attendre.py [secondes_max]     (par défaut 540 secondes)
Claude le lance en boucle pendant une séance de travail : dès qu'il rend la main, Claude traite la demande.
Il surveille tous les comptes : chaque demande affichée porte son compte (champ « compte »).
Pilote automatique : pour un compte où il est activé, il crée chaque jour, à l'heure choisie, la demande
« pilote_jour » des vidéos du jour (si l'ordinateur et Claude sont ouverts).
"""
import datetime, json, os, sys, time, pathlib, random, string
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from systeme import lire_texte
D = pathlib.Path(__file__).resolve().parent.parent / 'donnees'

def pilote(c, e):
    """Ajoute la demande du jour du pilote automatique si c'est l'heure. Renvoie vrai si l'état a changé."""
    p = e.get('pilote') or {}
    if not p.get('actif') or not e.get('plan_debut') or not e.get('plan'): return False
    maintenant = datetime.datetime.now()
    try:
        h, m = [int(x) for x in str(p.get('heure', '7h00')).replace(':', 'h').split('h')[:2]]
        jour = (maintenant.date() - datetime.date.fromisoformat(e['plan_debut'])).days + 1
    except Exception: return False
    if not 1 <= jour <= 30 or (maintenant.hour, maintenant.minute) < (h, m): return False
    if not [x for x in e['plan'] if int(x.get('jour', 0)) == jour and not x.get('faite')]: return False
    if any(d.get('type') == 'pilote_jour' and int(d.get('jour', 0)) == jour for d in e.get('demandes', [])): return False
    e['demandes'].append({'id': 'p' + format(int(time.time() * 1000), 'x') + ''.join(random.choices(string.ascii_lowercase, k=3)), 'statut': 'en_attente',
                          'quand': maintenant.isoformat(timespec='seconds'), 'type': 'pilote_jour', 'jour': jour, 'compte': c['id'], 'source': 'automatique'})
    return True

fin = time.time() + float(sys.argv[1] if len(sys.argv) > 1 else 540)
while True:
    att = []
    try: liste = json.loads(lire_texte(D / 'comptes.json')).get('comptes', [])
    except Exception: liste = []
    for c in liste:
        f = D / 'comptes' / c['id'] / 'etat.json'
        try: e = json.loads(lire_texte(f))
        except Exception: continue
        if pilote(c, e):
            tmp = f.with_suffix('.tmp'); tmp.write_text(json.dumps(e, ensure_ascii=False, indent=1), encoding='utf-8'); os.replace(tmp, f)
        att += [{**d, 'compte': d.get('compte') or c['id'], 'nom_du_compte': c.get('nom')} for d in e.get('demandes', []) if d.get('statut') == 'en_attente']
    if att: print(json.dumps(sorted(att, key=lambda d: d.get('quand', '')), ensure_ascii=False, indent=1)); sys.exit(0)
    if time.time() >= fin: break
    time.sleep(1.5)
print('Aucune demande pour le moment.')
