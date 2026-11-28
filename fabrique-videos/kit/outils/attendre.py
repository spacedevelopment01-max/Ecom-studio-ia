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

def nouvelle_demande(e, c, **champs):
    e['demandes'].append({'id': 'p' + format(int(time.time() * 1000), 'x') + ''.join(random.choices(string.ascii_lowercase, k=3)), 'statut': 'en_attente',
                          'quand': datetime.datetime.now().isoformat(timespec='seconds'), 'compte': c['id'], 'source': 'automatique', **champs})

def pilote(c, e):
    """Le pilote automatique : la demande des vidéos du jour à l'heure choisie, le rattrapage d'un jour manqué (ordinateur
    éteint) et la suite du plan avant qu'il ne s'épuise. Renvoie vrai si l'état a changé."""
    p = e.get('pilote') or {}
    if not p.get('actif') or not e.get('plan_debut') or not e.get('plan'): return False
    maintenant = datetime.datetime.now()
    try:
        h, m = [int(x) for x in str(p.get('heure', '7h00')).replace(':', 'h').split('h')[:2]]
        jour = (maintenant.date() - datetime.date.fromisoformat(e['plan_debut'])).days + 1
    except Exception: return False
    if jour < 1: return False
    D_ = e.get('demandes', [])
    deja = lambda j: any(d.get('type') == 'pilote_jour' and int(d.get('jour', 0)) == j for d in D_)
    reste = lambda j: [x for x in e['plan'] if int(x.get('jour', 0)) == j and not x.get('faite')]
    change = False
    # 1. la suite du plan : 30 jours de plus, préparés quand il en reste moins de 4
    fin_plan = max(int(x.get('jour', 0)) for x in e['plan'])
    if fin_plan - jour < 4 and not any(d.get('type') == 'plan_suite' and (d.get('statut') in ('en_attente', 'en_cours') or int(d.get('de', 0)) == fin_plan + 1) for d in D_):
        nouvelle_demande(e, c, type='plan_suite', de=fin_plan + 1, a=fin_plan + 30, par_jour=int((e.get('horaires') or {}).get('par_jour') or 1))
        change = True
    # 2. le rattrapage : un jour des 3 derniers que le pilote n'a jamais traité (ordinateur éteint ou Clap fermé à l'heure)
    if p.get('depuis'):
        try: debut_pilote = datetime.date.fromisoformat(str(p['depuis'])[:10])
        except Exception: debut_pilote = maintenant.date()
    else: debut_pilote = maintenant.date()
    for j in range(max(1, jour - 3), jour):
        date_j = datetime.date.fromisoformat(e['plan_debut']) + datetime.timedelta(days=j - 1)
        if date_j >= debut_pilote and reste(j) and not deja(j):
            nouvelle_demande(e, c, type='pilote_jour', jour=j, rattrapage=True); change = True
    # 3. les vidéos du jour, à l'heure choisie
    if (maintenant.hour, maintenant.minute) >= (h, m) and reste(jour) and not deja(jour):
        nouvelle_demande(e, c, type='pilote_jour', jour=jour); change = True
    return change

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
