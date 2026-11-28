#!/usr/bin/env python3
"""Le pilote automatique (Clap Pilote) : appelé par outils/attendre.py pour chaque compte. Chaque jour à l'heure choisie, la
demande des vidéos du jour ; le rattrapage d'un jour manqué ; la suite du plan quand il en reste moins de 4 jours."""
import datetime, time, random, string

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

